-- Links someone has chosen to share: a trip for the person at home, or the story of a tramp. Each row holds a copy of
-- just what the link shows. Browsers only reach their own rows. Whoever has a link reads it through the share function,
-- one id at a time, so nobody can list them. Turning a link off deletes its row.
create table public.shares (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'), -- 128 random bits, made on the device
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('trip', 'story')),
  about text not null check (length(about) between 1 and 300), -- the plan or tramp it came from
  data jsonb not null check (length(data::text) <= 600000),
  mark text not null check (length(mark) <= 40), -- a fingerprint of data, to tell when the plan has changed since
  out_at bigint, -- when they said they were out safe, in ms
  ends bigint, -- when the link stops working, in ms; null means when it is turned off
  changed bigint not null, -- in ms
  unique (user_id, kind, about),
  check (kind = 'story' or ends is not null)
);
alter table public.shares enable row level security;
revoke all on public.shares from anon, authenticated;
grant select, insert, delete on public.shares to authenticated;
grant update (data, mark, out_at, ends, changed) on public.shares to authenticated;
grant select, delete on public.shares to service_role;

create policy "read own shares" on public.shares for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own shares" on public.shares for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own shares" on public.shares for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "remove own shares" on public.shares for delete to authenticated using ((select auth.uid()) = user_id);
