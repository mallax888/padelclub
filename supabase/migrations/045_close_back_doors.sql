-- Closing back doors found in the live access rules (December 2026).
--
-- Some rules on the live database were added by hand in the Supabase dashboard and never recorded here; a few
-- starter rules from 001 were never tightened. Every one of these let a player (or a signed-out visitor) do
-- directly against the database something the app only ever does on its server. Already run on the live
-- database; recorded here so every copy of the database matches. Safe to re-run.
begin;

-- The card payment reference on a booking. On the live database already (added by hand); recorded here.
alter table public.bookings add column if not exists stripe_payment_id text;

-- 1. Courts: an old hand-made rule let front desk at any club change any club's courts and prices. Owners only now.
drop policy if exists "Admins can manage courts" on public.courts;

-- 2. Player profiles: only signed-in people can look up players (was: anyone on the internet).
drop policy if exists "Members can view all profiles" on public.profiles;
create policy "Members can view all profiles" on public.profiles for select using (auth.role() = 'authenticated');

-- 3. Profiles could be created by anyone, even signed out. New profiles are made by the sign-up process itself.
drop policy if exists "Service role can insert profiles" on public.profiles;

-- 4. Bookings: a player could edit their own booking directly (mark it paid, change the price). The app does this on the server.
drop policy if exists "Users can cancel own bookings" on public.bookings;

-- 5. Bookings: a new booking from a player must start unpaid, so it is released if they never pay.
drop policy if exists "Users can create bookings" on public.bookings;
create policy "Users can create bookings" on public.bookings for insert with check (
  auth.uid() = user_id
  and date >= (current_date - interval '1 day') and date <= (current_date + interval '180 days')
  and status = 'confirmed' and payment_method = 'card'
  and stripe_payment_id is null and paid_cents is null and pay_by is null and regular_id is null and refund_cents is null
);

-- 6. Split shares: a player could mark their own share as paid without paying. Payments are recorded on the server.
drop policy if exists "Users can update their own splits" on public.booking_splits;

-- 7. Split shares: only the booker can add shares, only to their own booking, and only as unpaid.
drop policy if exists "Users can insert splits" on public.booking_splits;
create policy "Users can insert splits" on public.booking_splits for insert with check (
  auth.uid() = invited_by and status = 'pending'
  and exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);

-- 8. Notifications: any player could send any message to any member. Now only "pay your share" requests to their own split players.
drop policy if exists "Anyone authenticated can insert notifications" on public.notifications;
drop policy if exists "Players can ask split players to pay" on public.notifications;
create policy "Players can ask split players to pay" on public.notifications for insert to authenticated with check (
  type = 'split_request'
  and exists (select 1 from public.booking_splits s where s.user_id = notifications.user_id and s.invited_by = auth.uid())
);

-- 9. Credit records: a player could add credit records for themselves. Only the server writes these.
drop policy if exists "System can insert transactions" on public.credit_transactions;

-- 10. Match results: any player could add fake results. The app records results on the server.
drop policy if exists "Anyone authenticated can record matches" on public.matches;
drop policy if exists "Members can insert matches" on public.matches;

-- 11. Tournament scores: a player could rewrite any part of their own match. Scores are entered on the server.
drop policy if exists "Players can score their own tournament match" on public.tournament_matches;

commit;
