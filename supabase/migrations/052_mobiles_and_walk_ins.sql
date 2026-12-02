-- Mobile numbers and walk-in bookings.
--
-- profiles.sms_offers: the player said yes to texts about specials and offers from their club (game reminders need no
-- such yes: they are about a booking the player made). sms_offers_at records when, as the law asks. The mobile itself
-- goes in profiles.phone, which already exists. Only the server reads or writes these (through the app's own route), so
-- they are not granted to players.
--
-- bookings.payment_method 'counter': a walk-in paid for at the club's own counter (cash or the club's EFTPOS), allowed
-- only where the owner has switched it on (venue_settings.walkin_counter). No money goes through PadelMate for it.
--
-- Safe to re-run.

begin;

alter table public.profiles add column if not exists sms_offers boolean not null default false;
alter table public.profiles add column if not exists sms_offers_at timestamptz;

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
  check (payment_method in ('card', 'credits', 'membership_allowance', 'staff_block', 'counter'));

alter table public.venue_settings add column if not exists walkin_counter boolean not null default false;

commit;
