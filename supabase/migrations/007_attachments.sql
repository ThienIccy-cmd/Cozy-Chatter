-- Chat attachments. The bucket is public: anyone who has a file's (random) link can open it.
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', true, 10485760)
on conflict (id) do update set public = true, file_size_limit = 10485760;

-- Signed-in users may only upload into their own folder
drop policy if exists "attachments upload own folder" on storage.objects;
create policy "attachments upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
