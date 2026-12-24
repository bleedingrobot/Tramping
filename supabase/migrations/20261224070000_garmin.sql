-- Each person's Garmin key. Only the garmin function reads this table: no browser can, signed in or not.
create table public.garmin_links (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key text not null check (length(key) between 8 and 4096),
  token text not null,
  token_ends bigint not null -- in ms
);
alter table public.garmin_links enable row level security;
revoke all on public.garmin_links from anon, authenticated;
grant select, insert, update, delete on public.garmin_links to service_role;
