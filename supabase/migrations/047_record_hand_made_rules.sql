-- Access rules that were added by hand on the live database and never recorded in these files. Recorded here
-- exactly as they are live (December 2026), so a database built from these files behaves like the live one.
-- Nothing to run on the live database: it already has them. Safe to re-run.

drop policy if exists "Users can view their own splits" on public.booking_splits;
create policy "Users can view their own splits" on public.booking_splits for select
  using ((auth.uid() = user_id) or (auth.uid() = invited_by));

drop policy if exists "Anyone authenticated can view matches" on public.matches;
create policy "Anyone authenticated can view matches" on public.matches for select to authenticated using (true);
drop policy if exists "Members can view matches" on public.matches;
create policy "Members can view matches" on public.matches for select using (auth.uid() is not null);

drop policy if exists "Users can update their own notifications" on public.notifications;
create policy "Users can update their own notifications" on public.notifications for update to authenticated using (user_id = auth.uid());
drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());

drop policy if exists "Anyone authenticated can view open match players" on public.open_match_players;
create policy "Anyone authenticated can view open match players" on public.open_match_players for select to authenticated using (true);
drop policy if exists "Organizers can update match player status" on public.open_match_players;
create policy "Organizers can update match player status" on public.open_match_players for update to authenticated
  using (exists (select 1 from public.open_matches where open_matches.id = open_match_players.match_id and open_matches.organizer_id = auth.uid()));
drop policy if exists "Users can join open matches as themselves" on public.open_match_players;
create policy "Users can join open matches as themselves" on public.open_match_players for insert to authenticated with check (player_id = auth.uid());
drop policy if exists "Users can leave open matches they joined" on public.open_match_players;
create policy "Users can leave open matches they joined" on public.open_match_players for delete to authenticated using (player_id = auth.uid());

drop policy if exists "Anyone authenticated can view public open matches" on public.open_matches;
create policy "Anyone authenticated can view public open matches" on public.open_matches for select
  using ((visibility = 'public') or (organizer_id = auth.uid()));
drop policy if exists "Organizers can update their own open matches" on public.open_matches;
create policy "Organizers can update their own open matches" on public.open_matches for update using (organizer_id = auth.uid());
drop policy if exists "Users can create their own open matches" on public.open_matches;
create policy "Users can create their own open matches" on public.open_matches for insert with check (organizer_id = auth.uid());

-- 001 created "Staff can view all profiles", which looks up profiles from inside a profiles rule (it loops). It is
-- not on the live database (it was removed by hand); with "Members can view all profiles" it was never needed.
drop policy if exists "Staff can view all profiles" on public.profiles;
