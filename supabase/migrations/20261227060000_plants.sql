-- Plants someone has found are kept as items too.
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('visit', 'plan', 'tramp', 'time', 'photo', 'pin', 'bird', 'guide', 'fall', 'plant'));
