-- A nightly backup of everyone's record, so something deleted by mistake can be put back. Nothing in a browser can reach
-- it, signed in or not. Each night keeps only what changed, so any night can be looked back at. Nothing is ever cleared.
-- Garmin keys are left out on purpose, and so are share links, which are copies already.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema backup;
revoke all on schema backup from public;

create table backup.items (
  user_id uuid not null, -- not tied to auth.users, so the backup outlives the account
  kind text not null,
  id text not null,
  saved_at timestamptz not null,
  data jsonb,
  edited bigint, -- null if the row had vanished from public.items altogether
  deleted boolean not null,
  primary key (user_id, kind, id, saved_at)
);
create table backup.runs (
  at timestamptz primary key,
  items int not null, -- how many had changed since the night before
  photos jsonb -- what the backup function said: files copied, put back, failed and left for want of room. Null if it never answered
);
alter table backup.items enable row level security;
alter table backup.runs enable row level security;

-- The pictures are copied to a bucket of their own. It has no policies, so browsers cannot read, add or remove anything.
insert into storage.buckets (id, name, public) values ('photo-backups', 'photo-backups', false);

-- Lets the database call the backup function, and is good for nothing else. Made here, so nobody has seen it.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'backup_key', 'Sent to the backup function by the nightly job');

create function backup.save_items(at timestamptz) returns int
  language plpgsql set search_path = '' as $$
declare n int;
begin
  with last as (
    select distinct on (b.user_id, b.kind, b.id) b.* from backup.items b order by b.user_id, b.kind, b.id, b.saved_at desc
  )
  insert into backup.items (user_id, kind, id, saved_at, data, edited, deleted)
  select i.user_id, i.kind, i.id, at, i.data, i.edited, i.deleted
    from public.items i left join last l on (l.user_id, l.kind, l.id) = (i.user_id, i.kind, i.id)
    where l.id is null or (l.data, l.edited, l.deleted) is distinct from (i.data, i.edited, i.deleted)
  union all
  select l.user_id, l.kind, l.id, at, null, null, true
    from last l left join public.items i on (l.user_id, l.kind, l.id) = (i.user_id, i.kind, i.id)
    where i.id is null and l.edited is not null;
  get diagnostics n = row_count;
  return n;
end $$;

create function backup.save_photos() returns void
  language sql set search_path = '' as $$
  select net.http_post(
    url := 'https://iiyvjiorwfsroejrevdr.supabase.co/functions/v1/backup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-backup-key', (select decrypted_secret from vault.decrypted_secrets where name = 'backup_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000);
$$;

create function backup.nightly() returns void
  language plpgsql set search_path = '' as $$
declare now_ timestamptz := clock_timestamp();
begin
  insert into backup.runs (at, items) values (now_, backup.save_items(now_));
  perform backup.save_photos();
end $$;

-- Puts items back as they were at a moment, and has their pictures put back too. Devices take it in at their next sync.
-- Anything added since then stays. Leave out kinds or ids to mean all of them.
create function backup.restore(who uuid, as_of timestamptz, kinds text[] default null, ids text[] default null) returns int
  language plpgsql set search_path = '' as $$
declare n int; ms bigint := extract(epoch from clock_timestamp()) * 1000;
begin
  perform backup.save_items(clock_timestamp()); -- so that this can be undone
  insert into public.items as i (user_id, kind, id, data, edited, deleted)
  select o.user_id, o.kind, o.id, o.data, ms, false from (
    select distinct on (b.kind, b.id) b.* from backup.items b
      where b.user_id = who and b.saved_at <= as_of and (kinds is null or b.kind = any (kinds)) and (ids is null or b.id = any (ids))
      order by b.kind, b.id, b.saved_at desc
  ) o where not o.deleted
  on conflict (user_id, kind, id) do update set data = excluded.data, deleted = false, edited = greatest(excluded.edited, i.edited + 1)
    where i.deleted or i.data is distinct from excluded.data;
  get diagnostics n = row_count;
  perform backup.save_photos();
  return n;
end $$;

-- What the backup function needs from the database. Both want the key as well.
create function public.backup_photos_todo(key text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  with files as (
    select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0) as size, o.created_at from storage.objects o where not o.is_delete_marker
  ), mine as (select * from files where bucket_id = 'photos'), kept as (select * from files where bucket_id = 'photo-backups')
  select jsonb_build_object(
    'room', 900000000 - (select coalesce(sum(size), 0) from files), -- the free plan holds 1 GB, and new photos need some of it
    'copy', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'size', size) order by created_at), '[]') from mine where name not in (select name from kept)),
    'back', (select coalesce(jsonb_agg(jsonb_build_object('name', k.name, 'size', k.size)), '[]') from kept k -- lost, though the photo is still in the record
      join public.items i on i.kind = 'photo' and not i.deleted and k.name in (i.user_id || '/' || i.id || '.jpg', i.user_id || '/' || i.id || '-s.jpg')
      where k.name not in (select name from mine)))
  where key = (select decrypted_secret from vault.decrypted_secrets where name = 'backup_key');
$$;
create function public.backup_photos_done(key text, result jsonb) returns void
  language sql security definer set search_path = '' as $$
  update backup.runs set photos = result where at = (select max(at) from backup.runs)
    and key = (select decrypted_secret from vault.decrypted_secrets where name = 'backup_key');
$$;
revoke execute on function public.backup_photos_todo(text), public.backup_photos_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.backup_photos_todo(text), public.backup_photos_done(text, jsonb) to service_role;
revoke execute on all functions in schema backup from public, anon, authenticated;

select cron.schedule('nightly-backup', '20 14 * * *', 'select backup.nightly()'); -- 2:20 or 3:20 at night in New Zealand
