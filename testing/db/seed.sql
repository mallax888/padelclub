insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','owner@test.nz','pw12345678','{"full_name":"Olivia Owner"}'),
 ('a0000000-0000-0000-0000-000000000002','desk@test.nz','pw12345678','{"full_name":"Dan Desk"}'),
 ('a0000000-0000-0000-0000-000000000003','alice@test.nz','pw12345678','{"full_name":"Alice Booker"}'),
 ('a0000000-0000-0000-0000-000000000004','ben@test.nz','pw12345678','{"full_name":"Ben Friend"}'),
 ('a0000000-0000-0000-0000-000000000005','cara@test.nz','pw12345678','{"full_name":"Cara Other"}')
on conflict do nothing;
update public.profiles p set email = u.email, phone = '021 555 000' || right(p.id::text,1), onboarding_completed = true, home_venue_slug = 'auckland-takapuna',
  full_name = u.raw_user_meta_data->>'full_name', skill_level = 'intermediate', skill_rating = 3.5
  from auth.users u where u.id = p.id;
update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-000000000001';
update public.profiles set role = 'staff', managed_venue_slug = 'auckland-takapuna' where id = 'a0000000-0000-0000-0000-000000000002';
insert into public.courts (id, name, type, venue_slug, price_per_hour, is_active) values
 ('c0000000-0000-0000-0000-000000000001','Court 1','doubles','auckland-takapuna',60,true),
 ('c0000000-0000-0000-0000-000000000002','Court 2','doubles','auckland-takapuna',60,true) on conflict do nothing;
insert into public.bookings (id, user_id, court_id, date, start_time, end_time, duration_minutes, status, price_nzd, payment_method, stripe_payment_id) values
 ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003','c0000000-0000-0000-0000-000000000001', current_date + 1, '18:00','19:30',90,'confirmed',90,'card','pi_test') on conflict do nothing;
insert into public.booking_splits (booking_id, invited_by, user_id, amount_nzd, status) values
 ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004',22.5,'pending');
insert into public.open_matches (booking_id, organizer_id, venue_slug, court_id, date, start_time, end_time, visibility, match_type, skill_min, skill_max, spots_total, status)
 values ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003','auckland-takapuna','c0000000-0000-0000-0000-000000000001', current_date + 1,'18:00','19:30','public','casual',0,7,4,'open');
insert into public.open_match_players (match_id, player_id, status) select id, 'a0000000-0000-0000-0000-000000000003','accepted' from public.open_matches;
