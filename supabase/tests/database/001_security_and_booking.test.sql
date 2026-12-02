-- pgTAP suite — run with `npx supabase test db` (requires the local stack / Docker).
-- Mirrors the most critical assertions of scripts/db/verify.mjs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- Every public table has RLS enabled
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'RLS is enabled on every public table'
);

-- Anonymous visitors -----------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok($$ select plate_number from public.vehicles $$, '42501', null,
  'anon cannot read plate numbers');
select throws_ok($$ select * from public.customers $$, '42501', null,
  'anon cannot read customers');
select throws_ok($$ select public.submit_reservation_request('{}') $$, '42501', null,
  'anon cannot submit directly to the database');
select ok((select count(*) from public.vehicles) > 0, 'anon reads the published fleet');
select is((select count(*)::int from public.vehicles where not is_published), 0,
  'anon never sees unpublished vehicles');

reset role;

-- Staff --------------------------------------------------------------------------
create temporary table t_ids as
select
  (select id from public.vehicles where slug = 'dacia-sandero-2024-1') as vehicle_id,
  (select id from public.locations where type = 'agency') as location_id;
grant select on t_ids to authenticated, service_role;

-- Two competing requests for the same dates (as the server)
set local role service_role;
create temporary table t_req as
select
  (public.submit_reservation_request(jsonb_build_object(
    'vehicle_id', vehicle_id, 'start_at', now() + interval '300 days', 'end_at', now() + interval '304 days',
    'pickup_location_id', location_id, 'return_location_id', location_id, 'consent', true,
    'customer', jsonb_build_object('full_name', 'Test Un', 'phone', '+212699100001', 'date_of_birth', '1990-01-01')
  )) ->> 'id')::uuid as r1,
  (public.submit_reservation_request(jsonb_build_object(
    'vehicle_id', vehicle_id, 'start_at', now() + interval '301 days', 'end_at', now() + interval '305 days',
    'pickup_location_id', location_id, 'return_location_id', location_id, 'consent', true,
    'customer', jsonb_build_object('full_name', 'Test Deux', 'phone', '+212699100002', 'date_of_birth', '1990-01-01')
  )) ->> 'id')::uuid as r2
from t_ids;
grant select on t_req to authenticated;
reset role;

-- Manager (the agent role is retired: one administration space)
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}', true);

select ok((select count(*) from public.customers) > 0, 'manager reads customers');
select is(
  (select (public.transition_reservation(r1, 'confirmed')).status from t_req),
  'confirmed'::public.reservation_status, 'manager confirms the first request');
select throws_ok($$ select public.transition_reservation((select r2 from t_req), 'confirmed') $$,
  '23P01', null, 'database refuses the overlapping confirmation (double booking)');
select throws_ok($$ update public.reservations set status = 'cancelled' where id = (select r1 from t_req) $$,
  '42501', null, 'status cannot be changed outside the workflow');
select throws_ok($$ update public.staff_profiles set role = 'owner' where id = auth.uid() $$,
  '42501', null, 'staff cannot promote themselves');
select throws_ok($$ select public.admin_update_staff(auth.uid(), 'owner', true) $$,
  '42501', null, 'only the owner manages the team');

-- Payments (phase 6): written only through record_payment(), no card data
select throws_ok(
  $$ insert into public.payments (reservation_id, kind, method, amount_mad, recorded_by)
     values ((select r1 from t_req), 'rental', 'cash', 10, auth.uid()) $$,
  '42501', null, 'payments cannot be inserted directly');
select is(
  (select (public.record_payment(jsonb_build_object(
     'reservation_id', r1, 'kind', 'rental', 'method', 'cash', 'amount_mad', 100))).kind from t_req),
  'rental'::public.payment_kind, 'manager records a payment');
select is(
  (select payment_status from public.reservation_payment_summary where reservation_id = (select r1 from t_req)),
  'partially_paid', 'payment status follows the ledger');
select throws_ok(
  $$ select public.record_payment(jsonb_build_object('reservation_id', (select r1 from t_req), 'kind', 'rental',
       'method', 'card', 'amount_mad', 10, 'note', '4111 1111 1111 1111')) $$,
  '23514', null, 'card numbers are refused');
select throws_ok(
  $$ insert into public.notification_log (kind, recipient, subject, status) values ('confirmed', 'x@y.ma', 'x', 'sent') $$,
  '42501', null, 'the e-mail log is written by the server only');
select throws_ok($$ update public.reviews set status = 'approved' $$,
  '42501', null, 'reviews are moderated only through moderate_review()');

-- Retired agent: deactivated, sees and does nothing
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is((select count(*)::int from public.customers), 0, 'a retired agent reads no customers');
select is((select count(*)::int from public.payments), 0, 'a retired agent reads no payments');
select is((select count(*)::int from public.audit_log), 0, 'a retired agent cannot read the audit log');
select throws_ok(
  $$ insert into public.availability_blocks (vehicle_id, period, kind)
     values ((select vehicle_id from t_ids), tstzrange(now() + interval '500 days', now() + interval '502 days'), 'maintenance') $$,
  '42501', null, 'a retired agent cannot create maintenance blocks');
select throws_ok(
  $$ select public.void_payment((select id from public.payments limit 1), 'Erreur') $$,
  '42501', null, 'a retired agent cannot void a payment');
reset role;
select throws_ok(
  $$ update public.staff_profiles set is_active = true where id = 'a0000000-0000-4000-8000-000000000003' $$,
  '23514', null, 'the database refuses any active agent');

-- Visitors
set local role anon;
select throws_ok($$ select public.dashboard_summary(6) $$, '42501', null, 'visitors cannot read dashboard figures');
select throws_ok($$ select count(*) from public.notification_log $$, '42501', null, 'visitors cannot read the e-mail log');
select throws_ok($$ select count(*) from public.payments $$, '42501', null, 'visitors cannot read payments');
select throws_ok($$ select count(*) from public.reviews $$, '42501', null, 'visitors cannot read the reviews table');
select throws_ok($$ select public.create_review_invitation(gen_random_uuid()) $$, '42501', null,
  'visitors cannot create review links');
select is((public.review_invitation_info(repeat('x', 43)) ->> 'state'), 'invalid', 'an unknown review link is refused');
select ok((public.published_reviews(3) ? 'count'), 'visitors read published reviews through the function');
reset role;

select * from finish();
rollback;
