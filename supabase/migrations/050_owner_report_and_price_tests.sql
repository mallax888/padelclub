-- The monthly owner report and pricing suggestions.
--
-- price_tests: a price change an owner tries for four weeks from Suggestions (a quiet time cheaper, a full time
-- dearer, or one court cheaper). It applies to games on dates from starts_on to ends_on; "Keep it" makes it
-- permanent (status 'kept', no end date), "Stop" ends it today, and when the four weeks are up it simply stops
-- applying, so nothing has to run to end it. days are 0 = Sunday .. 6 = Saturday; no days means every day, no
-- times means all day, no court means every court.
-- suggestion_snoozes: "Not now" hides a suggestion for a while.
-- monthly_report_log: one monthly report per club per month, so the job never sends it twice.
--
-- Only the server reads and writes these (owners through the app's own routes). Safe to re-run.

begin;

create table if not exists public.price_tests (
  id               uuid primary key default gen_random_uuid(),
  venue_slug       text not null,
  kind             text not null check (kind in ('quiet', 'full', 'court')),
  title            text not null,
  court_id         uuid references public.courts(id) on delete cascade,
  days             smallint[],
  start_time       time,
  end_time         time,
  change_per_hour  integer not null check (change_per_hour between -100 and 100 and change_per_hour <> 0),
  status           text not null default 'trying' check (status in ('trying', 'kept', 'stopped')),
  starts_on        date not null,
  ends_on          date,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  check (end_time is null or start_time is null or end_time > start_time)
);
create index if not exists price_tests_venue on public.price_tests (venue_slug) where status in ('trying', 'kept');
alter table public.price_tests enable row level security;
revoke all on public.price_tests from anon, authenticated;

create table if not exists public.suggestion_snoozes (
  venue_slug  text not null,
  key         text not null,
  until       date not null,
  primary key (venue_slug, key)
);
alter table public.suggestion_snoozes enable row level security;
revoke all on public.suggestion_snoozes from anon, authenticated;

create table if not exists public.monthly_report_log (
  venue_slug  text not null,
  month       date not null,
  owners      integer not null default 0,
  sent_at     timestamptz not null default now(),
  primary key (venue_slug, month)
);
alter table public.monthly_report_log enable row level security;
revoke all on public.monthly_report_log from anon, authenticated;

commit;
