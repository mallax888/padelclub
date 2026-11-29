-- A player can't book a time that has already started.
--
-- The booking screen greys these times out and checks again at payment, but a page left open, an old app version or
-- anything talking to the database directly could still get one through. This puts the rule in the database: a player's
-- new booking is refused when its start time (in the club's own time zone) is now or earlier.
--
-- Not affected: bookings that already exist, the club team's own bookings and court blocks (staff and owners can still
-- put a walk-in on the diary after the fact), and anything PadelMate's server does with its service key.
--
-- Built to fail safe: if anything goes wrong while checking, the booking goes through as it always did. Safe to re-run.

create or replace function public.padelmate_venue_timezone(slug text)
returns text
language sql
immutable
as $$
  select case
    when slug like 'syd-%' then 'Australia/Sydney'
    when slug like 'mel-%' then 'Australia/Melbourne'
    when slug like 'bri-%' then 'Australia/Brisbane'
    when slug like 'per-%' then 'Australia/Perth'
    when slug like 'adl-%' then 'Australia/Adelaide'
    when slug like 'jhb-%' or slug like 'cpt-%' or slug like 'dbn-%' or slug like 'pta-%' or slug like 'nelspruit%' then 'Africa/Johannesburg'
    else 'Pacific/Auckland'
  end
$$;

create or replace function public.block_booking_in_the_past()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  started boolean := false;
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
    select timezone(public.padelmate_venue_timezone(c.venue_slug), (new.date + new.start_time)::timestamp) <= now()
      into started
      from public.courts c
     where c.id = new.court_id;
    started := coalesce(started, false);
  exception when others then
    started := false;   -- could not check: let the booking through
  end;

  if started then
    raise exception 'That time has already started. Pick a later time.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists block_booking_in_the_past on public.bookings;
create trigger block_booking_in_the_past
  before insert on public.bookings
  for each row execute function public.block_booking_in_the_past();
