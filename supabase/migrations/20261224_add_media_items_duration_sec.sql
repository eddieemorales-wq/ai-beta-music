-- Migration: add duration_sec and dashboard feed index to public.media_items

begin;

alter table public.media_items
  add column if not exists duration_sec integer;

alter table public.media_items
  drop constraint if exists media_items_duration_sec_nonneg;

alter table public.media_items
  add constraint media_items_duration_sec_nonneg
  check (duration_sec is null or duration_sec >= 0);

create index if not exists media_items_creator_created_idx
  on public.media_items (creator_id, created_at desc);

commit;
