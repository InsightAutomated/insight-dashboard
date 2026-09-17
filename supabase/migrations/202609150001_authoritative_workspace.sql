-- Insight OS Phase 0 + 1: one authenticated, revisioned workspace authority.
-- Populate approved_workspace_owners manually with the primary auth.users id
-- before first hosted sign-in. Browser clients cannot add themselves.

create table public.approved_workspace_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  approved_at timestamptz not null default now(),
  note text
);

alter table public.approved_workspace_owners enable row level security;
create or replace function public.is_approved_workspace_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.approved_workspace_owners where user_id = auth.uid()
  );
$$;

create policy "Approved owners can verify only themselves"
  on public.approved_workspace_owners for select
  using (auth.uid() = user_id);

create table public.workspace_heads (
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id text not null default 'primary' check (workspace_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  schema_version integer not null check (schema_version > 0),
  revision bigint not null check (revision > 0),
  payload jsonb not null,
  committed_at timestamptz not null,
  last_operation_id uuid not null,
  primary key (owner_id, workspace_id)
);

create table public.workspace_versions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id text not null,
  revision bigint not null check (revision > 0),
  schema_version integer not null check (schema_version > 0),
  payload jsonb not null,
  committed_at timestamptz not null,
  operation_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  request_hash text not null,
  primary key (owner_id, workspace_id, revision),
  unique (owner_id, workspace_id, operation_id),
  foreign key (owner_id, workspace_id) references public.workspace_heads(owner_id, workspace_id) on delete cascade
);

create table public.workspace_mutation_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id text not null,
  operation_id uuid not null,
  base_revision bigint not null check (base_revision >= 0),
  committed_revision bigint not null check (committed_revision > 0),
  schema_version integer not null check (schema_version > 0),
  request_hash text not null,
  created_at timestamptz not null,
  primary key (owner_id, workspace_id, operation_id),
  foreign key (owner_id, workspace_id, committed_revision)
    references public.workspace_versions(owner_id, workspace_id, revision) on delete cascade
);

create index workspace_versions_owner_committed_idx
  on public.workspace_versions(owner_id, workspace_id, committed_at desc);

alter table public.workspace_heads enable row level security;
alter table public.workspace_versions enable row level security;
alter table public.workspace_mutation_receipts enable row level security;

create policy "Owners read their workspace head"
  on public.workspace_heads for select
  using (auth.uid() = owner_id and public.is_approved_workspace_owner());
create policy "Owners read their workspace versions"
  on public.workspace_versions for select
  using (auth.uid() = owner_id and public.is_approved_workspace_owner());
create policy "Owners read their mutation receipts"
  on public.workspace_mutation_receipts for select
  using (auth.uid() = owner_id and public.is_approved_workspace_owner());

create or replace function public.assert_valid_workspace_payload(p_payload jsonb, p_schema_version integer)
returns void
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_key text;
  v_section jsonb;
  v_collection text;
begin
  if p_schema_version is distinct from 2
    or jsonb_typeof(p_payload) is distinct from 'object'
    or p_payload ->> 'format' is distinct from 'insight-os-workspace'
    or p_payload -> 'version' is distinct from '2'::jsonb
    or jsonb_typeof(p_payload -> 'sections') is distinct from 'object'
    or jsonb_object_length(p_payload -> 'sections') is distinct from 9 then
    raise exception using errcode = '22023', message = 'Invalid authoritative workspace envelope.';
  end if;

  for v_key, v_collection in
    select * from (values
      ('insight-os.lead-pipeline.v1', 'leads'),
      ('insight-os.client-directory.v1', 'clients'),
      ('insight-os.project-portfolio.v1', 'projects'),
      ('insight-os.proposal-library.v1', 'proposals'),
      ('insight-os.knowledge-library.v1', 'entries'),
      ('insight-os.activity-timeline.v1', 'events'),
      ('insight-os.tasks.v1', 'tasks'),
      ('insight-os.research.v1', 'records'),
      ('insight-os.finder-reviews.v1', 'sessions')
    ) as required_sections(storage_key, collection_name)
  loop
    if jsonb_typeof(p_payload -> 'sections' -> v_key) is distinct from 'string' then
      raise exception using errcode = '22023', message = 'Authoritative workspace is missing a required section.';
    end if;
    begin
      v_section := (p_payload -> 'sections' ->> v_key)::jsonb;
    exception when others then
      raise exception using errcode = '22023', message = 'Authoritative workspace section is not valid JSON.';
    end;
    if v_section -> 'version' is distinct from '1'::jsonb or jsonb_typeof(v_section -> v_collection) is distinct from 'array' then
      raise exception using errcode = '22023', message = 'Authoritative workspace section has an unsupported shape.';
    end if;
  end loop;
end;
$$;

create or replace function public.workspace_head_json(p_owner_id uuid, p_workspace_id text, p_revision bigint default null)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'ownerId', v.owner_id,
    'workspaceId', v.workspace_id,
    'revision', v.revision,
    'schemaVersion', v.schema_version,
    'payload', v.payload,
    'committedAt', v.committed_at,
    'operationId', v.operation_id
  )
  from public.workspace_versions v
  where v.owner_id = p_owner_id
    and v.workspace_id = p_workspace_id
    and v.revision = coalesce(p_revision, (
      select h.revision from public.workspace_heads h
      where h.owner_id = p_owner_id and h.workspace_id = p_workspace_id
    ));
$$;

create or replace function public.get_workspace_head(p_workspace_id text default 'primary')
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if not public.is_approved_workspace_owner() then raise exception using errcode = '42501', message = 'Approved Insight OS owner required.'; end if;
  return public.workspace_head_json(v_owner, p_workspace_id);
end;
$$;

create or replace function public.initialize_workspace(
  p_workspace_id text,
  p_operation_id uuid,
  p_schema_version integer,
  p_payload jsonb,
  p_request_hash text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_existing_revision bigint;
  v_receipt public.workspace_mutation_receipts%rowtype;
  v_version public.workspace_versions%rowtype;
begin
  if v_owner is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if not public.is_approved_workspace_owner() then raise exception using errcode = '42501', message = 'Approved Insight OS owner required.'; end if;
  if p_operation_id is null or p_request_hash is null or length(p_request_hash) <> 64 then raise exception using errcode = '22023', message = 'A valid operation identity is required.'; end if;
  perform public.assert_valid_workspace_payload(p_payload, p_schema_version);

  select * into v_receipt from public.workspace_mutation_receipts
    where owner_id = v_owner and workspace_id = p_workspace_id and operation_id = p_operation_id;
  if found then
    select * into v_version from public.workspace_versions
      where owner_id = v_owner and workspace_id = p_workspace_id and revision = v_receipt.committed_revision;
    if v_receipt.base_revision <> 0
      or v_receipt.schema_version <> p_schema_version
      or v_receipt.request_hash <> p_request_hash
      or v_version.payload <> p_payload then
      raise exception using errcode = '22023', message = 'Operation ID was already used for a different workspace request.';
    end if;
    return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, v_receipt.committed_revision));
  end if;

  select revision into v_existing_revision from public.workspace_heads
    where owner_id = v_owner and workspace_id = p_workspace_id;
  if found then
    return jsonb_build_object('status', 'conflict', 'currentRevision', v_existing_revision);
  end if;

  insert into public.workspace_heads(owner_id, workspace_id, schema_version, revision, payload, committed_at, last_operation_id)
    values (v_owner, p_workspace_id, p_schema_version, 1, p_payload, v_now, p_operation_id);
  insert into public.workspace_versions(owner_id, workspace_id, revision, schema_version, payload, committed_at, operation_id, metadata, request_hash)
    values (v_owner, p_workspace_id, 1, p_schema_version, p_payload, v_now, p_operation_id, coalesce(p_metadata, '{}'::jsonb), p_request_hash);
  insert into public.workspace_mutation_receipts(owner_id, workspace_id, operation_id, base_revision, committed_revision, schema_version, request_hash, created_at)
    values (v_owner, p_workspace_id, p_operation_id, 0, 1, p_schema_version, p_request_hash, v_now);
  return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, 1));
exception when unique_violation then
  select * into v_receipt from public.workspace_mutation_receipts
    where owner_id = v_owner and workspace_id = p_workspace_id and operation_id = p_operation_id;
  if found then
    select * into v_version from public.workspace_versions
      where owner_id = v_owner and workspace_id = p_workspace_id and revision = v_receipt.committed_revision;
    if v_receipt.base_revision = 0
      and v_receipt.schema_version = p_schema_version
      and v_receipt.request_hash = p_request_hash
      and v_version.payload = p_payload then
      return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, v_receipt.committed_revision));
    end if;
  end if;
  select revision into v_existing_revision from public.workspace_heads where owner_id = v_owner and workspace_id = p_workspace_id;
  return jsonb_build_object('status', 'conflict', 'currentRevision', v_existing_revision);
end;
$$;

create or replace function public.commit_workspace(
  p_workspace_id text,
  p_expected_revision bigint,
  p_operation_id uuid,
  p_schema_version integer,
  p_payload jsonb,
  p_request_hash text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_committed_revision bigint;
  v_current_revision bigint;
  v_current_committed_at timestamptz;
  v_receipt public.workspace_mutation_receipts%rowtype;
  v_version public.workspace_versions%rowtype;
begin
  if v_owner is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if not public.is_approved_workspace_owner() then raise exception using errcode = '42501', message = 'Approved Insight OS owner required.'; end if;
  if p_expected_revision < 1 or p_operation_id is null or p_request_hash is null or length(p_request_hash) <> 64 then raise exception using errcode = '22023', message = 'A valid revision and operation identity are required.'; end if;
  perform public.assert_valid_workspace_payload(p_payload, p_schema_version);

  select * into v_receipt from public.workspace_mutation_receipts
    where owner_id = v_owner and workspace_id = p_workspace_id and operation_id = p_operation_id;
  if found then
    select * into v_version from public.workspace_versions
      where owner_id = v_owner and workspace_id = p_workspace_id and revision = v_receipt.committed_revision;
    if v_receipt.base_revision <> p_expected_revision
      or v_receipt.schema_version <> p_schema_version
      or v_receipt.request_hash <> p_request_hash
      or v_version.payload <> p_payload then
      raise exception using errcode = '22023', message = 'Operation ID was already used for a different workspace request.';
    end if;
    return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, v_receipt.committed_revision));
  end if;

  update public.workspace_heads
    set revision = revision + 1,
        schema_version = p_schema_version,
        payload = p_payload,
        committed_at = v_now,
        last_operation_id = p_operation_id
    where owner_id = v_owner and workspace_id = p_workspace_id and revision = p_expected_revision
    returning revision into v_committed_revision;

  if not found then
    -- The row may have been locked by the first delivery of this same operation.
    select * into v_receipt from public.workspace_mutation_receipts
      where owner_id = v_owner and workspace_id = p_workspace_id and operation_id = p_operation_id;
    if found then
      select * into v_version from public.workspace_versions
        where owner_id = v_owner and workspace_id = p_workspace_id and revision = v_receipt.committed_revision;
      if v_receipt.base_revision <> p_expected_revision
        or v_receipt.schema_version <> p_schema_version
        or v_receipt.request_hash <> p_request_hash
        or v_version.payload <> p_payload then
        raise exception using errcode = '22023', message = 'Operation ID was already used for a different workspace request.';
      end if;
      return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, v_receipt.committed_revision));
    end if;
    select revision, committed_at into v_current_revision, v_current_committed_at from public.workspace_heads
      where owner_id = v_owner and workspace_id = p_workspace_id;
    return jsonb_build_object('status', 'conflict', 'currentRevision', v_current_revision, 'committedAt', v_current_committed_at);
  end if;

  insert into public.workspace_versions(owner_id, workspace_id, revision, schema_version, payload, committed_at, operation_id, metadata, request_hash)
    values (v_owner, p_workspace_id, v_committed_revision, p_schema_version, p_payload, v_now, p_operation_id, coalesce(p_metadata, '{}'::jsonb), p_request_hash);
  insert into public.workspace_mutation_receipts(owner_id, workspace_id, operation_id, base_revision, committed_revision, schema_version, request_hash, created_at)
    values (v_owner, p_workspace_id, p_operation_id, p_expected_revision, v_committed_revision, p_schema_version, p_request_hash, v_now);
  return jsonb_build_object('status', 'ok', 'head', public.workspace_head_json(v_owner, p_workspace_id, v_committed_revision));
end;
$$;

revoke all on public.approved_workspace_owners, public.workspace_heads, public.workspace_versions, public.workspace_mutation_receipts from anon;
revoke all on public.approved_workspace_owners, public.workspace_heads, public.workspace_versions, public.workspace_mutation_receipts from authenticated;
grant select on public.approved_workspace_owners, public.workspace_heads, public.workspace_versions, public.workspace_mutation_receipts to authenticated;

revoke all on function public.get_workspace_head(text) from public, anon;
revoke all on function public.initialize_workspace(text, uuid, integer, jsonb, text, jsonb) from public, anon;
revoke all on function public.commit_workspace(text, bigint, uuid, integer, jsonb, text, jsonb) from public, anon;
revoke all on function public.workspace_head_json(uuid, text, bigint) from public, anon, authenticated;
revoke all on function public.assert_valid_workspace_payload(jsonb, integer) from public, anon, authenticated;
grant execute on function public.get_workspace_head(text) to authenticated;
grant execute on function public.initialize_workspace(text, uuid, integer, jsonb, text, jsonb) to authenticated;
grant execute on function public.commit_workspace(text, bigint, uuid, integer, jsonb, text, jsonb) to authenticated;
revoke all on function public.is_approved_workspace_owner() from public, anon;
grant execute on function public.is_approved_workspace_owner() to authenticated;
