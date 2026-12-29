-- Plans one signed-up person sends to another. A row holds a copy of just that plan, never the sender's record. No browser
-- can reach the table: the functions below are the only way in, and each works out who is asking from their sign-in.
-- People see each other's names, never addresses. A plan sent to a typed address is kept the same way whether or not
-- anyone has signed up with it, so nothing here says who has an account.
create table public.plan_offers (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid references auth.users (id) on delete cascade, -- picked from the list
  to_email text check (length(to_email) between 3 and 200 and to_email = lower(to_email)), -- or typed
  about text not null check (length(about) between 1 and 300), -- the sender's plan it is a copy of
  data jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 200000), -- null once it has been answered
  state text not null default 'waiting' check (state in ('waiting', 'added', 'declined')),
  sent_at timestamptz not null default now(),
  check (num_nonnulls(to_user, to_email) = 1),
  check (state <> 'waiting' or data is not null),
  unique nulls not distinct (from_user, about, to_user, to_email)
);
create index on public.plan_offers (to_user);
create index on public.plan_offers (to_email);
alter table public.plan_offers enable row level security;
revoke all on public.plan_offers from public, anon, authenticated;

-- Who someone is according to Google. What is kept in auth.users can be changed by the person themselves; this can't.
create function public.google_person(who uuid) returns table (name text, email text)
  language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(left(trim(coalesce(i.identity_data->>'full_name', i.identity_data->>'name')), 100), ''), 'Someone with no name'),
    case when i.identity_data->>'email_verified' = 'true' then lower(i.identity_data->>'email') end
  from auth.identities i where i.user_id = who and i.provider = 'google' order by i.created_at limit 1;
$$;

-- Everyone else who has signed up.
create function public.plan_people() returns table (id uuid, name text)
  language sql stable security definer set search_path = '' as $$
  select u.id, g.name from auth.users u cross join lateral public.google_person(u.id) g
  where u.id <> auth.uid() and exists (select 1 from public.google_person(auth.uid())) order by lower(g.name), u.id;
$$;

create function public.send_plan(people uuid[], emails text[], plan_id text, plan jsonb) returns void
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); who uuid; address text;
begin
  if not exists (select 1 from public.google_person(me)) then raise exception 'signed-out'; end if;
  if plan is null or jsonb_typeof(plan->'days') is distinct from 'array' then raise exception 'not-a-plan'; end if;
  delete from public.plan_offers where sent_at < now() - interval '60 days';
  if (select count(*) from public.plan_offers where from_user = me and sent_at > now() - interval '1 day')
    + coalesce(cardinality(people), 0) + coalesce(cardinality(emails), 0) > 100 then raise exception 'too-many'; end if;
  -- Sending again replaces the copy sent before, under a new id, so it is offered afresh.
  foreach who in array coalesce(people, '{}') loop
    if who = me or not exists (select 1 from public.google_person(who)) then raise exception 'nobody'; end if;
    delete from public.plan_offers where from_user = me and about = plan_id and to_user = who;
    insert into public.plan_offers (from_user, to_user, about, data) values (me, who, plan_id, plan);
  end loop;
  foreach address in array coalesce(emails, '{}') loop
    address := lower(trim(address));
    if address !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'bad-address'; end if;
    delete from public.plan_offers where from_user = me and about = plan_id and to_email = address;
    insert into public.plan_offers (from_user, to_email, about, data) values (me, address, plan_id, plan);
  end loop;
end $$;

-- The plans waiting for whoever is asking. One sent both by name and by address comes once.
create function public.plans_for_me() returns table (id uuid, sender text, data jsonb, sent bigint)
  language sql stable security definer set search_path = '' as $$
  select distinct on (o.from_user, o.about) o.id, g.name, o.data, (extract(epoch from o.sent_at) * 1000)::bigint
  from public.plan_offers o cross join lateral public.google_person(o.from_user) g
  where o.state = 'waiting' and o.from_user <> auth.uid() and o.sent_at > now() - interval '60 days'
    and (o.to_user = auth.uid() or o.to_email = (select p.email from public.google_person(auth.uid()) p))
  order by o.from_user, o.about, o.sent_at desc, o.id;
$$;

-- Adds or turns down a plan. The copy is cleared from here either way.
create function public.answer_plan(offer uuid, added boolean) returns void
  language sql security definer set search_path = '' as $$
  update public.plan_offers o set state = case when added then 'added' else 'declined' end, data = null
  from public.plan_offers x
  where x.id = offer and o.from_user = x.from_user and o.about = x.about and o.state = 'waiting' and o.sent_at <= x.sent_at
    and (x.to_user = auth.uid() or x.to_email = (select p.email from public.google_person(auth.uid()) p))
    and (o.to_user = auth.uid() or o.to_email = (select p.email from public.google_person(auth.uid()) p));
$$;

-- What the person asking has sent. A plan turned down is not told apart from one still waiting.
create function public.plans_i_sent() returns table (id uuid, about text, who text, added boolean, sent bigint)
  language sql stable security definer set search_path = '' as $$
  select o.id, o.about, coalesce(o.to_email, (select g.name from public.google_person(o.to_user) g)), o.state = 'added', (extract(epoch from o.sent_at) * 1000)::bigint
  from public.plan_offers o where o.from_user = auth.uid() and o.sent_at > now() - interval '60 days' order by o.sent_at desc, o.id;
$$;

create function public.take_back_plan(offer uuid) returns void
  language sql security definer set search_path = '' as $$
  delete from public.plan_offers where id = offer and from_user = auth.uid();
$$;

revoke execute on function public.google_person(uuid), public.plan_people(), public.send_plan(uuid[], text[], text, jsonb), public.plans_for_me(),
  public.answer_plan(uuid, boolean), public.plans_i_sent(), public.take_back_plan(uuid) from public, anon, authenticated;
grant execute on function public.plan_people(), public.send_plan(uuid[], text[], text, jsonb), public.plans_for_me(),
  public.answer_plan(uuid, boolean), public.plans_i_sent(), public.take_back_plan(uuid) to authenticated;
