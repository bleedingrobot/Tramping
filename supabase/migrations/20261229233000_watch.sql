-- The watch app: which watch belongs to whom, and the routes sent to it. Only the watch function reads these tables: no browser can, signed in or not.
create table public.watch_links (
  print text primary key check (length(print) = 64), -- a fingerprint of the watch's key, never the key
  user_id uuid references auth.users (id) on delete cascade, -- empty until the code is typed into the site
  code text unique check (length(code) = 6),
  made bigint not null -- in ms
);
create index watch_links_user on public.watch_links (user_id);
create table public.watch_routes (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) <= 100),
  name text not null check (length(name) <= 60),
  km real not null,
  fit text not null check (length(fit) <= 400000), -- the course file, in base64
  sent bigint not null, -- in ms
  primary key (user_id, id)
);
alter table public.watch_links enable row level security;
alter table public.watch_routes enable row level security;
revoke all on public.watch_links, public.watch_routes from anon, authenticated;
grant select, insert, update, delete on public.watch_links, public.watch_routes to service_role;
