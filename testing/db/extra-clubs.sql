-- More clubs with courts (two countries' worth) so the club picker has something to choose between.
insert into public.courts (name, type, venue_slug, price_per_hour, is_active)
select 'Court 1', 'doubles', s, 60, true from unnest(array['auckland-albany','auckland-merton','auckland-brownsbay','wellington','christchurch',
  'per-padel360','per-padelwest','syd-tribe-padel','syd-sidewall-social','mel-recess-padel','jhb-rb-club','cpt-atlantic-padel']) s
where not exists (select 1 from public.courts c where c.venue_slug = s);
