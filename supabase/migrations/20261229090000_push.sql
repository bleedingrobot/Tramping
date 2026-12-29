-- A notification on someone's phone or computer when they are sent a plan, for those who turn it on. push_subs holds the
-- address each browser gave for this and push_keys the pair of keys that signs what is sent. No browser can reach either
-- table: the functions below are the only way in, and each works out who is asking from their sign-in.
create table public.push_subs (
  -- Only the browsers' own push services, so that nobody can have the site call an address of their choosing.
  endpoint text primary key check (length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  saved timestamptz not null default now()
);
create index on public.push_subs (user_id);
create table public.push_keys (
  id int primary key default 1 check (id = 1),
  public text not null,
  private jsonb not null -- made by the push function the first time it runs, so nobody has seen it
);
alter table public.push_subs enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_subs, public.push_keys from public, anon, authenticated;

-- Lets the database call the push function, and is good for nothing else.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_key', 'Sent to the push function when a plan is sent');

-- The key a browser needs before it can be sent anything.
create function public.push_public() returns text
  language sql stable security definer set search_path = '' as $$ select k.public from public.push_keys k $$;

-- Turns notifications on for this browser. One browser belongs to whoever turned them on last.
create function public.save_push(address text, p256dh text, auth text) returns void
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.google_person(me)) then raise exception 'signed-out'; end if;
  insert into public.push_subs as s (endpoint, user_id, p256dh, auth) values (address, me, save_push.p256dh, save_push.auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved = now();
  delete from public.push_subs s where s.user_id = me and s.endpoint not in (select x.endpoint from public.push_subs x where x.user_id = me order by x.saved desc limit 10);
end $$;
create function public.drop_push(address text) returns void
  language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = address and user_id = auth.uid();
$$;

-- What the push function needs from the database. All want the key as well.
create function public.push_work(key text, offer uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'keys', (select jsonb_build_object('public', k.public, 'private', k.private) from public.push_keys k),
    'offer', (select jsonb_build_object('sender', g.name, 'plan', left(o.data->>'name', 200), 'days', jsonb_array_length(o.data->'days'), 'tag', md5(o.from_user::text || o.about)) -- the tag is the same for a plan sent again
      from public.plan_offers o cross join lateral public.google_person(o.from_user) g where o.id = offer and o.state = 'waiting'),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]')
      from public.push_subs s join public.plan_offers o on o.id = offer and o.state = 'waiting' and s.user_id <> o.from_user
        and (s.user_id = o.to_user or o.to_email = (select p.email from public.google_person(s.user_id) p))))
  where key = (select decrypted_secret from vault.decrypted_secrets where name = 'push_key');
$$;
create function public.push_make(key text, public_key text, private_key jsonb) returns void
  language sql security definer set search_path = '' as $$
  insert into public.push_keys (public, private) select public_key, private_key
    where key = (select decrypted_secret from vault.decrypted_secrets where name = 'push_key') on conflict do nothing;
$$;
-- Browsers that no longer want anything.
create function public.push_gone(key text, addresses text[]) returns void
  language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = any (addresses)
    and key = (select decrypted_secret from vault.decrypted_secrets where name = 'push_key');
$$;

create function public.push_call(offer uuid) returns void
  language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://iiyvjiorwfsroejrevdr.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select decrypted_secret from vault.decrypted_secrets where name = 'push_key')),
    body := jsonb_build_object('offer', offer),
    timeout_milliseconds := 20000);
$$;
-- Whatever goes wrong here, the plan itself is still sent.
create function public.push_offer() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  perform public.push_call(new.id) where exists (select 1 from public.push_subs);
  return null;
exception when others then
  raise warning 'No notification sent: %', sqlerrm;
  return null;
end $$;
create trigger push_offer after insert on public.plan_offers for each row execute function public.push_offer();

revoke execute on function public.push_public(), public.save_push(text, text, text), public.drop_push(text), public.push_work(text, uuid), public.push_make(text, text, jsonb),
  public.push_gone(text, text[]), public.push_call(uuid), public.push_offer() from public, anon, authenticated;
grant execute on function public.push_public(), public.save_push(text, text, text), public.drop_push(text) to authenticated;
grant execute on function public.push_work(text, uuid), public.push_make(text, text, jsonb), public.push_gone(text, text[]) to service_role;
