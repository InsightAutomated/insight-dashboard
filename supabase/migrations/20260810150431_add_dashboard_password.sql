alter table public.training_dashboard add column if not exists access_hash text;

update public.training_dashboard
  set access_hash = '7964faf5a26e77ff5fc247ec516224f0f28327bc80fe0a39b4539f53a07cd52c'
  where id = '7f3c2a91-5d48-4e0b-9c6f-1b8a2d4e7f50';

drop policy if exists "dash_select" on public.training_dashboard;
drop policy if exists "dash_update" on public.training_dashboard;

-- Access requires the correct password hash sent as a request header
create policy "dash_select" on public.training_dashboard
  for select to anon
  using (access_hash = ((current_setting('request.headers', true))::json->>'x-dash-key'));

create policy "dash_update" on public.training_dashboard
  for update to anon
  using (access_hash = ((current_setting('request.headers', true))::json->>'x-dash-key'))
  with check (access_hash = ((current_setting('request.headers', true))::json->>'x-dash-key'));
