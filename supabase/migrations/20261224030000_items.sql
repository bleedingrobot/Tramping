-- One row for each bagged hut, plan, tramp and leg time, private to whoever saved it.
create table public.items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('visit', 'plan', 'tramp', 'time')),
  id text not null check (length(id) between 1 and 300),
  data jsonb,
  edited bigint not null check (edited >= 0), -- when it was changed on the device, in ms
  deleted boolean not null default false,
  primary key (user_id, kind, id),
  check (deleted or data is not null)
);

alter table public.items enable row level security;
revoke all on public.items from anon, authenticated;
grant select, insert, update on public.items to authenticated;

create policy "read own items" on public.items for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own items" on public.items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "change own items" on public.items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- A device that has been offline must not write over a newer change.
create function public.keep_newer_item() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.edited < old.edited then return null; end if;
  return new;
end $$;
revoke execute on function public.keep_newer_item() from public, anon, authenticated;
create trigger keep_newer_item before update on public.items
  for each row execute function public.keep_newer_item();
