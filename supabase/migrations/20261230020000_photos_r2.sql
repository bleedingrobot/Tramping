-- The pictures moved to Cloudflare R2, which the database cannot see into. The backup function lists what is there, and asks
-- here for the rest: which files the record still needs, which came from Google Takeout (no second copy), and what is still in
-- Supabase's own storage from before the move, or from a device that has not picked up the new site yet.
create function public.backup_photos_known(key text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  with names as (
    select unnest(array[i.user_id || '/' || i.id || '.jpg', i.user_id || '/' || i.id || '-s.jpg']) as name, coalesce(i.data ->> 'takeout' = 'true', false) as takeout
      from public.items i where i.kind = 'photo' and not i.deleted
  ), files as (
    select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0) as size from storage.objects o where not o.is_delete_marker
  )
  select jsonb_build_object(
    'live', (select coalesce(jsonb_agg(name), '[]') from names),
    'takeout', (select coalesce(jsonb_agg(name), '[]') from names where takeout),
    'old', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'size', size)), '[]') from files where bucket_id = 'photos'),
    'oldKept', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'size', size)), '[]') from files where bucket_id = 'photo-backups'))
  where key = (select decrypted_secret from vault.decrypted_secrets where name = 'backup_key');
$$;
revoke execute on function public.backup_photos_known(text) from public, anon, authenticated;
grant execute on function public.backup_photos_known(text) to service_role;
