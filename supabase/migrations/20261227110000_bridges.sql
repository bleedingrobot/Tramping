-- Swingbridges, footbridges, walkwires and cableways someone has crossed are kept as items too.
-- This adds to whatever kinds are allowed already, so that it can't undo another change made on the same day.
do $$
declare rule text;
begin
  select pg_get_constraintdef(oid) into strict rule from pg_constraint where conrelid = 'public.items'::regclass and conname = 'items_kind_check';
  if position('''bridge''' in rule) = 0 then
    alter table public.items drop constraint items_kind_check;
    execute 'alter table public.items add constraint items_kind_check ' || replace(rule, 'ARRAY[', 'ARRAY[''bridge''::text, ');
  end if;
end $$;
