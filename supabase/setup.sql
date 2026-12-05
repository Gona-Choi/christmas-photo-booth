-- Photo booth: run this once in Supabase → SQL Editor → New query → Run.
-- It makes a private "booth" bucket. The booth can upload, and anyone with a
-- QR link can read a file only during its first 24 hours.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booth', 'booth', false, 52428800, array['image/jpeg', 'video/mp4', 'video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "booth upload" on storage.objects;
create policy "booth upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'booth' and (storage.foldername(name))[1] = 'u');

drop policy if exists "booth read 24h" on storage.objects;
create policy "booth read 24h" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'booth' and created_at > now() - interval '24 hours');
