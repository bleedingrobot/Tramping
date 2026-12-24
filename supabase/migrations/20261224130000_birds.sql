-- Birds heard or seen at a hut sync like the rest of the record.
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('visit', 'plan', 'tramp', 'time', 'photo', 'pin', 'bird'));
