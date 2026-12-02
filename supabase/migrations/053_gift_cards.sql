-- Gift cards: credit to play at one club, bought in the app and paid by card (the money goes to that club, like a
-- booking). The person it is for gets an email (now, or on the day the buyer chose) and adds it to their account; it
-- then comes off their bookings at that club.
--
-- gift_cards: one per card. balance is worked out from gift_card_uses, never stored, so it can't drift.
-- gift_card_uses: credit taken by a booking. 'held' while the rest is being paid by card (given back if that payment
-- never comes), 'used' once the booking is paid. A cancellation gives credit back by lowering amount_cents (all of
-- it with enough notice, half after that, the same rule as the club's cancellations).
-- bookings.payment_method 'gift': a booking gift credit paid for in full.
-- Under NZ law a gift card must last at least 3 years: expires_on is set to 3 years after payment.
-- Only the server reads and writes these. Safe to re-run.

begin;

create table if not exists public.gift_cards (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  venue_slug        text not null,
  amount_cents      integer not null check (amount_cents between 500 and 100000),
  currency          text not null default 'nzd',
  buyer_id          uuid references public.profiles(id) on delete set null,
  buyer_name        text,
  to_name           text not null,
  to_email          text not null,
  message           text,
  send_on           date,
  status            text not null default 'unpaid' check (status in ('unpaid', 'paid', 'cancelled')),
  stripe_session_id text,
  stripe_payment_id text,
  paid_at           timestamptz,
  sent_at           timestamptz,
  expires_on        date,
  redeemed_by       uuid references public.profiles(id) on delete set null,
  redeemed_at       timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists gift_cards_owner on public.gift_cards (redeemed_by, venue_slug) where status = 'paid';
create index if not exists gift_cards_venue on public.gift_cards (venue_slug, paid_at);
create index if not exists gift_cards_to_send on public.gift_cards (send_on) where status = 'paid' and sent_at is null;
alter table public.gift_cards enable row level security;
revoke all on public.gift_cards from anon, authenticated;

create table if not exists public.gift_card_uses (
  id            uuid primary key default gen_random_uuid(),
  gift_card_id  uuid not null references public.gift_cards(id) on delete cascade,
  booking_id    uuid references public.bookings(id) on delete set null,
  user_id       uuid references public.profiles(id) on delete set null,
  amount_cents  integer not null check (amount_cents >= 0),
  status        text not null default 'held' check (status in ('held', 'used', 'released')),
  created_at    timestamptz not null default now()
);
create index if not exists gift_card_uses_card on public.gift_card_uses (gift_card_id);
create index if not exists gift_card_uses_booking on public.gift_card_uses (booking_id);
alter table public.gift_card_uses enable row level security;
revoke all on public.gift_card_uses from anon, authenticated;

do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.bookings'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%payment_method%'
  loop
    execute format('alter table public.bookings drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.bookings add constraint bookings_payment_method_check
  check (payment_method in ('card', 'credits', 'membership_allowance', 'staff_block', 'counter', 'gift'));

-- How much of a booking gift credit paid, so My bookings can say so. Set by the server once it is used.
alter table public.bookings add column if not exists gift_cents integer;
-- A refund can now be gift credit back on the card.
alter table public.bookings drop constraint if exists bookings_refund_kind_check;
alter table public.bookings add constraint bookings_refund_kind_check check (refund_kind in ('card', 'credit', 'session', 'gift'));

-- A new booking from a player must still start unpaid (045), and with no gift credit on it.
drop policy if exists "Users can create bookings" on public.bookings;
create policy "Users can create bookings" on public.bookings for insert with check (
  auth.uid() = user_id
  and date >= (current_date - interval '1 day') and date <= (current_date + interval '180 days')
  and status = 'confirmed' and payment_method = 'card'
  and stripe_payment_id is null and paid_cents is null and pay_by is null and regular_id is null and refund_cents is null
  and gift_cents is null
);

-- Holds gift credit for a booking: all of what's due if the cards cover it, otherwise as much as leaves at least
-- 50 cents to pay by card (Stripe's smallest payment). Soonest-expiring card first. Anything this booking held
-- before (a second try at paying) is given back first. The cards are locked while this runs, so two payments at
-- once can't spend the same credit. Returns the cents held.
create or replace function public.gift_hold(p_user uuid, p_venue text, p_booking uuid, p_due integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  bal  integer;
  want integer;
  rest integer;
  part integer;
  c    record;
begin
  update gift_card_uses set status = 'released' where booking_id = p_booking and status = 'held';
  perform 1 from gift_cards where redeemed_by = p_user and venue_slug = p_venue and status = 'paid' for update;
  select coalesce(sum(left_cents), 0) into bal from (
    select g.amount_cents - coalesce((select sum(u.amount_cents) from gift_card_uses u where u.gift_card_id = g.id and u.status in ('held', 'used')), 0) as left_cents
      from gift_cards g
     where g.redeemed_by = p_user and g.venue_slug = p_venue and g.status = 'paid' and (g.expires_on is null or g.expires_on >= current_date)
  ) x;
  if bal <= 0 or p_due <= 0 then return 0; end if;
  want := case when bal >= p_due then p_due else greatest(0, least(bal, p_due - 50)) end;
  rest := want;
  for c in
    select g.id, g.amount_cents - coalesce((select sum(u.amount_cents) from gift_card_uses u where u.gift_card_id = g.id and u.status in ('held', 'used')), 0) as left_cents
      from gift_cards g
     where g.redeemed_by = p_user and g.venue_slug = p_venue and g.status = 'paid' and (g.expires_on is null or g.expires_on >= current_date)
     order by g.expires_on nulls last, g.redeemed_at
  loop
    exit when rest <= 0;
    part := least(c.left_cents, rest);
    if part > 0 then
      insert into gift_card_uses (gift_card_id, booking_id, user_id, amount_cents, status) values (c.id, p_booking, p_user, part, 'held');
      rest := rest - part;
    end if;
  end loop;
  return want - rest;
end $$;
revoke execute on function public.gift_hold(uuid, text, uuid, integer) from public, anon, authenticated;

commit;
