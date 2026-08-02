-- Insight OS V1: private, user-owned cloud data.
create table if not exists public.workspace_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.workspace_snapshots enable row level security;
create policy "Users can read their own workspace" on public.workspace_snapshots for select using (auth.uid() = user_id);
create policy "Users can insert their own workspace" on public.workspace_snapshots for insert with check (auth.uid() = user_id);
create policy "Users can update their own workspace" on public.workspace_snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete their own workspace" on public.workspace_snapshots for delete using (auth.uid() = user_id);

create table if not exists public.business_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('lead','client','project','proposal','task','knowledge','research','activity')),
  record_id text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, record_type, record_id)
);
alter table public.business_records enable row level security;
create policy "Users manage their own records" on public.business_records for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists business_records_user_type_idx on public.business_records(user_id, record_type);
