-- Photos brought in from Google Takeout get no second copy: the originals are still in Google Photos, and there can be thousands.
-- The app marks them, and their record always goes up before their pictures do.
create or replace function public.backup_photos_todo(key text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  with files as (
    select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0) as size, o.created_at from storage.objects o where not o.is_delete_marker
  ), mine as (select * from files where bucket_id = 'photos'), kept as (select * from files where bucket_id = 'photo-backups')
  select jsonb_build_object(
    'room', 900000000 - (select coalesce(sum(size), 0) from files), -- the free plan holds 1 GB, and new photos need some of it
    'copy', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'size', size) order by created_at), '[]') from mine where name not in (select name from kept)
      and name not in (select unnest(array[i.user_id || '/' || i.id || '.jpg', i.user_id || '/' || i.id || '-s.jpg']) from public.items i where i.kind = 'photo' and i.data ->> 'takeout' = 'true')),
    'back', (select coalesce(jsonb_agg(jsonb_build_object('name', k.name, 'size', k.size)), '[]') from kept k -- lost, though the photo is still in the record
      join public.items i on i.kind = 'photo' and not i.deleted and k.name in (i.user_id || '/' || i.id || '.jpg', i.user_id || '/' || i.id || '-s.jpg')
      where k.name not in (select name from mine)))
  where key = (select decrypted_secret from vault.decrypted_secrets where name = 'backup_key');
$$;
