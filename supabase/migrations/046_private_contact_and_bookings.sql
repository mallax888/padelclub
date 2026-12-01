-- Players' contact details and other people's bookings are private.
--
-- Before this, any signed-in player could read every player's email and phone number, and anyone at all could
-- read every booking (who booked, what they paid), because the app needed to show which courts are free.
--
--  * court_busy: a view of only what "is this court free?" needs (court, date, times, status). Players and
--    signed-out visitors read this instead of the bookings table.
--  * bookings: readable by the person who booked, the players in that game (split shares and accepted Open play
--    players) and the club team. The "Anyone can check availability" rule goes.
--  * profiles: other players can read everything except email and phone. A player reads their own full profile
--    through my_profile(). The club team reads contact details on the server.
--
-- Run it after the app update that reads court_busy and my_profile() is live (the app works either side).
-- Safe to re-run. A column added to profiles later must be granted to "authenticated" in its own update.

begin;

create or replace view public.court_busy as
  select id, court_id, date, start_time, end_time, duration_minutes, status, regular_id
  from public.bookings
  where status in ('confirmed', 'blocked');
revoke all on public.court_busy from anon, authenticated;
grant select on public.court_busy to anon, authenticated;

create or replace function public.plays_in_booking(p_booking_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.booking_splits s where s.booking_id = p_booking_id and s.user_id = auth.uid())
      or exists (select 1 from public.open_matches m join public.open_match_players p on p.match_id = m.id
                 where m.booking_id = p_booking_id and p.player_id = auth.uid() and p.status = 'accepted');
$$;
revoke execute on function public.plays_in_booking(uuid) from public, anon;
grant execute on function public.plays_in_booking(uuid) to authenticated;

drop policy if exists "Players can see games they play in" on public.bookings;
create policy "Players can see games they play in" on public.bookings for select to authenticated
  using (public.plays_in_booking(id));
drop policy if exists "Anyone can check availability" on public.bookings;

create or replace function public.my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

revoke select on public.profiles from anon, authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name not in ('email', 'phone');
  execute format('grant select (%s) on public.profiles to authenticated', cols);
  -- Signed-out visitors see no player rows at all (the read rule is signed-in only), but other tables' rules look
  -- up the reader's role, so they need the same columns to ask.
  execute format('grant select (%s) on public.profiles to anon', cols);
end $$;

commit;
