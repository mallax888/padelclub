-- The "Getting started" card on Today.
--
-- getting_started: one row per club per person on its team. desk_sheet_at is when they opened the printable desk
-- guide from the card (any one of the team doing it ticks "Put your booking code on the desk" for the club);
-- hidden_at is when they hid the card for themselves. Every other step ticks itself from the club's own data.
--
-- Only the server reads and writes this (through the app's own route). Safe to re-run.

begin;

create table if not exists public.getting_started (
  venue_slug     text not null,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  desk_sheet_at  timestamptz,
  hidden_at      timestamptz,
  primary key (venue_slug, user_id)
);
alter table public.getting_started enable row level security;
revoke all on public.getting_started from anon, authenticated;

commit;
