-- The last alerts read from the Department of Conservation, so DOC is asked at most once an hour however many people use
-- the site. One row. Only the doc-alerts function reaches it: no browser can, signed in or not.
create table public.doc_alerts (
  id int primary key default 1 check (id = 1),
  data jsonb, -- null until DOC first answers
  at bigint not null default 0, -- when DOC last answered, in ms
  tried bigint not null default 0 -- when it was last asked, in ms
);
insert into public.doc_alerts default values;
alter table public.doc_alerts enable row level security;
revoke all on public.doc_alerts from anon, authenticated;
grant select, update on public.doc_alerts to service_role;
