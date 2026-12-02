-- Gift cards on or off, per club (Club settings › Gift cards). On by default. Off: the club isn't offered on Give
-- padel and its players don't see the Christmas card on Home. Cards already sold keep working: by law they last
-- 3 years. Safe to re-run.
alter table public.venue_settings add column if not exists gift_cards_on boolean not null default true;
