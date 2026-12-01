-- Coming soon: a club players can see (with "Tell me when it opens") but not book yet. Off clubs stay hidden, live
-- clubs are bookable (048). The people waiting are told by email and in the app the day the club goes live.
-- Only the server reads and writes the waiting list. Safe to re-run.

begin;

alter table public.venue_settings add column if not exists coming_soon boolean not null default false;

create table if not exists public.club_waitlist (
  id          uuid primary key default gen_random_uuid(),
  venue_slug  text not null,
  email       text not null,
  user_id     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  notified_at timestamptz
);
create unique index if not exists club_waitlist_one_per_email on public.club_waitlist (venue_slug, lower(email));
alter table public.club_waitlist enable row level security;
revoke all on public.club_waitlist from anon, authenticated;

commit;
