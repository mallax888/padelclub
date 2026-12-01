alter table public.profiles add column if not exists nickname text, add column if not exists skill_level text, add column if not exists skill_rating numeric,
  add column if not exists email text, add column if not exists member_number serial, add column if not exists wins int default 0, add column if not exists losses int default 0,
  add column if not exists ranking_points int default 0, add column if not exists favourite_court text, add column if not exists bio text;
alter table public.courts add column if not exists venue_slug text default 'auckland-takapuna', add column if not exists sport text default 'padel';
alter table public.bookings add column if not exists reminder_sent_at timestamptz;
