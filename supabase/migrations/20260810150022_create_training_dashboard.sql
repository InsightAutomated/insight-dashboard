create table if not exists public.training_dashboard (
  id uuid primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.training_dashboard enable row level security;

-- Access is limited to the single dashboard row whose random id acts as an access key
create policy "dash_select" on public.training_dashboard
  for select to anon using (id = '7f3c2a91-5d48-4e0b-9c6f-1b8a2d4e7f50');
create policy "dash_update" on public.training_dashboard
  for update to anon using (id = '7f3c2a91-5d48-4e0b-9c6f-1b8a2d4e7f50')
  with check (id = '7f3c2a91-5d48-4e0b-9c6f-1b8a2d4e7f50');
