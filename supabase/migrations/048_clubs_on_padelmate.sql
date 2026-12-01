-- Clubs on PadelMate: only clubs switched on can be found and booked by players.
--
-- Until now every club in the app's own list counted as live, including clubs that have never signed up. A club is now
-- live only when PadelMate switches it on (Clubs and fees), or approves its sign-up request. Every club starts off.
-- Players don't see a club that is off, its club link stops working, and the database refuses new bookings there
-- (the club's own team can still put bookings and blocks on its diary while setting it up). Bookings already made
-- stay as they are. Safe to re-run.

begin;

alter table public.venue_settings add column if not exists is_live boolean not null default false;

-- The closed-club rule (043) now also covers clubs that are not live: no row, or is_live off.
create or replace function public.block_booking_when_club_closed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  closed boolean := false;
begin
  -- the server's own jobs
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  begin
    -- the club team (front desk and owners) can always put a booking or a block on the diary
    if exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('staff', 'admin')) then
      return new;
    end if;
    select not exists (
      select 1
      from public.courts c
      join public.venue_settings v on v.venue_slug = c.venue_slug
      where c.id = new.court_id and v.is_live = true and v.is_open_for_booking = true
    ) into closed;
  exception when others then
    closed := false;   -- could not check: let the booking through
  end;

  if closed then
    raise exception 'This club isn''t taking bookings right now.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

commit;
