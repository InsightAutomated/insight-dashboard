insert into storage.buckets (id, name, public)
values ('dashboard-files', 'dashboard-files', false)
on conflict (id) do nothing;
