-- =============================================================================
-- CarRental Pro — 0010 Management (Phase 6)
--   - payments: receipt numbers, references, voiding with a reason (never
--     deleted), card numbers refused, written only through functions
--   - payment status per reservation (unpaid / partially paid / paid / refunded)
--   - team: an owner cannot change their own role or deactivate themselves
--   - dashboard figures computed in the database from real data
-- Additive: no column, table or row is removed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Card data guard. The business never handles card numbers: card payments are
-- taken on the agency's terminal and only the amount is recorded here. Any
-- 13–19 digit run that passes the Luhn check is refused, wherever it appears.
-- -----------------------------------------------------------------------------
create function private.contains_card_number(t text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  m   text[];
  d   text;
  s   integer;
  n   integer;
  dbl boolean;
begin
  if t is null then
    return false;
  end if;
  for m in
    select regexp_matches(
      regexp_replace(t, '(?<=[0-9])[ .-](?=[0-9])', '', 'g'),
      '(?<![0-9])[0-9]{13,19}(?![0-9])', 'g')
  loop
    d := m[1];
    s := 0;
    dbl := false;
    for i in reverse length(d)..1 loop
      n := substr(d, i, 1)::integer;
      if dbl then
        n := n * 2;
        if n > 9 then n := n - 9; end if;
      end if;
      s := s + n;
      dbl := not dbl;
    end loop;
    if s % 10 = 0 then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

-- -----------------------------------------------------------------------------
-- Payments: new columns
-- -----------------------------------------------------------------------------
create sequence public.payment_receipt_seq;
grant usage on sequence public.payment_receipt_seq to service_role;

create function private.next_receipt_number()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select 'RC-' || to_char(now() at time zone 'Africa/Casablanca', 'YYYY') || '-'
         || lpad(nextval('public.payment_receipt_seq')::text, 6, '0');
$$;

-- Used by the column default and the check constraint below.
grant execute on function private.next_receipt_number(), private.contains_card_number(text)
  to authenticated, service_role;

alter table public.payments
  add column receipt_number text unique,
  add column reference      text check (reference is null or length(trim(reference)) between 1 and 60),
  add column voided_at      timestamptz,
  add column voided_by      uuid references public.staff_profiles (id) on delete set null,
  add column void_reason    text check (void_reason is null or length(trim(void_reason)) between 3 and 300),
  add constraint payments_note_length check (note is null or length(note) <= 500),
  add constraint payments_void_consistent check ((voided_at is null) = (void_reason is null)),
  add constraint payments_no_card_data check (
    not private.contains_card_number(note) and not private.contains_card_number(reference)
  );

-- Number the existing payments in the order they were received (not an
-- auditable business change, so the audit trigger is paused for it).
alter table public.payments disable trigger audit_row_change;
update public.payments p
   set receipt_number = n.num
  from (
    select id, private.next_receipt_number() as num
      from (select id from public.payments order by received_at, created_at, id) ordered
  ) n
 where n.id = p.id;
alter table public.payments enable trigger audit_row_change;

alter table public.payments
  alter column receipt_number set default private.next_receipt_number(),
  alter column receipt_number set not null;

create index payments_received_idx on public.payments (received_at desc);

-- Payments are written only through record_payment() / void_payment().
drop policy if exists "staff record payments" on public.payments;
revoke insert on public.payments from authenticated;

-- -----------------------------------------------------------------------------
-- Payment status per reservation (voided payments are ignored)
--   paid_mad      = rental payments − refunds
--   status        refunded when everything paid was given back
-- security_invoker: RLS of the caller applies (staff only).
-- -----------------------------------------------------------------------------
create view public.reservation_payment_summary
with (security_invoker = true)
as
with totals as (
  select
    r.id as reservation_id,
    r.total_mad,
    r.deposit_mad,
    coalesce(sum(p.amount_mad) filter (where p.kind = 'rental'), 0)
      - coalesce(sum(p.amount_mad) filter (where p.kind = 'refund'), 0)          as paid_mad,
    coalesce(sum(p.amount_mad) filter (where p.kind = 'refund'), 0)               as refunded_mad,
    coalesce(sum(p.amount_mad) filter (where p.kind = 'fee'), 0)                  as fees_paid_mad,
    coalesce(sum(p.amount_mad) filter (where p.kind = 'deposit'), 0)
      - coalesce(sum(p.amount_mad) filter (where p.kind = 'deposit_refund'), 0)  as deposit_held_mad,
    count(p.id)::integer                                                          as payments_count
  from public.reservations r
  left join public.payments p on p.reservation_id = r.id and p.voided_at is null
  group by r.id
)
select
  t.*,
  greatest(t.total_mad - t.paid_mad, 0) as balance_mad,
  case
    when t.paid_mad <= 0 and t.refunded_mad > 0 then 'refunded'
    when t.paid_mad <= 0 and t.total_mad > 0 then 'unpaid'
    when t.paid_mad < t.total_mad then 'partially_paid'
    else 'paid'
  end as payment_status
from totals t;

grant select on public.reservation_payment_summary to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- record_payment(p)
-- p: { reservation_id, kind, method, amount_mad, received_at?, reference?, note? }
-- Rules: staff only; rental payments cannot exceed the booking total; refunds
-- cannot exceed what was paid; deposit refunds cannot exceed the deposit held.
-- -----------------------------------------------------------------------------
create function public.record_payment(p jsonb)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  r          public.reservations;
  s          public.reservation_payment_summary;
  pay        public.payments;
  v_kind     public.payment_kind;
  v_method   public.payment_method;
  v_amount   numeric;
  v_received timestamptz;
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  begin
    v_kind     := (p ->> 'kind')::public.payment_kind;
    v_method   := (p ->> 'method')::public.payment_method;
    v_amount   := round((p ->> 'amount_mad')::numeric, 2);
    v_received := coalesce(nullif(p ->> 'received_at', '')::timestamptz, now());
  exception when others then
    perform private.fail('invalid_payment');
  end;
  if v_kind is null or v_method is null then
    perform private.fail('invalid_payment');
  end if;
  if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
    perform private.fail('invalid_amount');
  end if;
  if v_received > now() + interval '5 minutes' then
    perform private.fail('payment_in_future');
  end if;

  -- Lock the reservation so two payments cannot race past the limits.
  select * into r from public.reservations where id = nullif(p ->> 'reservation_id', '')::uuid for update;
  if not found then
    perform private.fail('reservation_not_found');
  end if;

  if (v_kind = 'rental' and r.status not in ('pending', 'confirmed', 'active', 'completed'))
     or (v_kind = 'deposit' and r.status not in ('pending', 'confirmed', 'active'))
     or (v_kind = 'fee' and r.status = 'rejected') then
    perform private.fail('payment_not_allowed');
  end if;

  select * into s from public.reservation_payment_summary where reservation_id = r.id;

  if v_kind = 'rental' and s.paid_mad + v_amount > r.total_mad then
    perform private.fail('payment_exceeds_total', greatest(r.total_mad - s.paid_mad, 0)::text);
  end if;
  if v_kind = 'refund' and v_amount > s.paid_mad then
    perform private.fail('refund_exceeds_paid', greatest(s.paid_mad, 0)::text);
  end if;
  if v_kind = 'deposit_refund' and v_amount > s.deposit_held_mad then
    perform private.fail('refund_exceeds_deposit', greatest(s.deposit_held_mad, 0)::text);
  end if;

  insert into public.payments (reservation_id, kind, method, amount_mad, received_at, recorded_by, reference, note)
  values (
    r.id, v_kind, v_method, v_amount, v_received, (select auth.uid()),
    nullif(trim(p ->> 'reference'), ''),
    nullif(trim(p ->> 'note'), '')
  )
  returning * into pay;
  return pay;
end;
$$;

-- -----------------------------------------------------------------------------
-- void_payment(id, reason): managers correct a mistake. The payment stays in
-- the ledger (and the audit log), marked as voided, and stops counting.
-- -----------------------------------------------------------------------------
create function public.void_payment(p_payment_id uuid, p_reason text)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  pay public.payments;
  s   public.reservation_payment_summary;
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    perform private.fail('reason_required');
  end if;

  select * into pay from public.payments where id = p_payment_id;
  if not found then
    perform private.fail('payment_not_found');
  end if;
  perform 1 from public.reservations where id = pay.reservation_id for update;
  if pay.voided_at is not null then
    perform private.fail('payment_already_voided');
  end if;

  update public.payments
     set voided_at = now(), voided_by = (select auth.uid()), void_reason = trim(p_reason)
   where id = p_payment_id
  returning * into pay;

  -- Voiding must not leave more refunded than paid.
  select * into s from public.reservation_payment_summary where reservation_id = pay.reservation_id;
  if s.paid_mad < 0 or s.deposit_held_mad < 0 then
    perform private.fail('void_breaks_balance');
  end if;
  return pay;
end;
$$;

revoke execute on function public.record_payment(jsonb), public.void_payment(uuid, text) from public, anon;
grant execute on function public.record_payment(jsonb), public.void_payment(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Team: same rules as before, plus nobody changes their own role or status
-- (an owner could otherwise lock themselves out by mistake).
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_staff(
  p_staff_id uuid,
  p_role public.staff_role,
  p_is_active boolean
)
returns public.staff_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  sp public.staff_profiles;
begin
  if not private.is_owner() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into sp from public.staff_profiles where id = p_staff_id for update;
  if not found then perform private.fail('staff_not_found'); end if;

  if sp.role = 'owner' and sp.is_active and (p_role <> 'owner' or not p_is_active)
     and (select count(*) from public.staff_profiles where role = 'owner' and is_active) <= 1 then
    perform private.fail('last_owner');
  end if;

  if p_staff_id = (select auth.uid()) and (p_role <> sp.role or p_is_active <> sp.is_active) then
    perform private.fail('cannot_change_self');
  end if;

  update public.staff_profiles
    set role = p_role, is_active = p_is_active
    where id = p_staff_id
    returning * into sp;
  return sp;
end;
$$;

-- -----------------------------------------------------------------------------
-- Dashboard figures (security invoker: RLS applies, staff only).
-- Revenue = confirmed, active and completed bookings, by pickup month
-- (Casablanca time). Collected = payments actually received, by month.
-- -----------------------------------------------------------------------------
create function public.dashboard_summary(p_months integer default 6)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      least(greatest(coalesce(p_months, 6), 1), 24) as months,
      date_trunc('month', now() at time zone 'Africa/Casablanca') as this_month
  ),
  months as (
    select (pr.this_month - make_interval(months => g))::date as month
    from params pr, generate_series(0, (select months from params) - 1) g
  ),
  booked as (
    select r.*,
           date_trunc('month', r.start_at at time zone 'Africa/Casablanca')::date as month
    from public.reservations r
    where r.status in ('confirmed', 'active', 'completed')
      and r.start_at >= ((select min(month) from months)::timestamp at time zone 'Africa/Casablanca')
  ),
  month_range as (
    select tstzrange(
             (select this_month from params) at time zone 'Africa/Casablanca',
             ((select this_month from params) + interval '1 month') at time zone 'Africa/Casablanca',
             '[)') as r
  )
  select jsonb_build_object(
    'monthly', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'month', m.month,
        'bookings', (select count(*) from booked b where b.month = m.month),
        'rental_days', (select coalesce(sum(b.rental_days), 0) from booked b where b.month = m.month),
        'booked_mad', (select coalesce(sum(b.total_mad), 0) from booked b where b.month = m.month),
        'collected_mad', (
          select coalesce(sum(case when p.kind = 'refund' then -p.amount_mad else p.amount_mad end), 0)
          from public.payments p
          where p.voided_at is null and p.kind in ('rental', 'fee', 'refund')
            and date_trunc('month', p.received_at at time zone 'Africa/Casablanca')::date = m.month)
      ) order by m.month), '[]'::jsonb)
      from months m
    ),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('source', x.source, 'bookings', x.n, 'booked_mad', x.mad) order by x.n desc), '[]'::jsonb)
      from (select b.source, count(*) as n, sum(b.total_mad) as mad from booked b group by b.source) x
    ),
    'top_vehicles', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'vehicle_id', x.vehicle_id, 'label', v.brand || ' ' || v.model || ' ' || v.year,
               'rental_days', x.days, 'booked_mad', x.mad) order by x.mad desc), '[]'::jsonb)
      from (
        select b.vehicle_id, sum(b.rental_days) as days, sum(b.total_mad) as mad
        from booked b group by b.vehicle_id order by sum(b.total_mad) desc limit 5
      ) x
      join public.vehicles v on v.id = x.vehicle_id
    ),
    'utilization_month', (
      -- rented hours this month / (active fleet × hours in the month)
      select case when fleet.n = 0 then 0 else least(100, round(100 * coalesce(sum(
               extract(epoch from (upper(rr.period * mr.r) - lower(rr.period * mr.r)))), 0)
             / (fleet.n * extract(epoch from (upper(mr.r) - lower(mr.r))))))::integer end
      from month_range mr
      cross join (select count(*) as n from public.vehicles where status = 'active' and deleted_at is null) fleet
      left join (
        select tstzrange(r.start_at, r.end_at, '[)') as period
        from public.reservations r
        where r.status in ('confirmed', 'active', 'completed')
      ) rr on rr.period && mr.r
      group by fleet.n, mr.r
    ),
    'to_collect_mad', (
      select coalesce(sum(s.balance_mad), 0)
      from public.reservation_payment_summary s
      join public.reservations r on r.id = s.reservation_id
      where r.status in ('active', 'completed')
    ),
    'deposits_held_mad', (
      select coalesce(sum(s.deposit_held_mad), 0) from public.reservation_payment_summary s
    )
  );
$$;

revoke execute on function public.dashboard_summary(integer) from public, anon;
grant execute on function public.dashboard_summary(integer) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Totals for the payments page (all matching rows, never a truncated page).
-- Security invoker: staff only through RLS. Dates are Casablanca days.
-- -----------------------------------------------------------------------------
create function public.payment_totals(
  p_from date,
  p_to date,
  p_method public.payment_method default null,
  p_kind public.payment_kind default null,
  p_include_voided boolean default false
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with rows as (
    select p.kind, p.method, p.amount_mad
    from public.payments p
    where p.received_at >= (p_from::timestamp at time zone 'Africa/Casablanca')
      and p.received_at < ((p_to + 1)::timestamp at time zone 'Africa/Casablanca')
      and (p_method is null or p.method = p_method)
      and (p_kind is null or p.kind = p_kind)
      and (p_include_voided or p.voided_at is null)
  )
  select jsonb_build_object(
    'count', (select count(*) from rows),
    'net_mad', (select coalesce(sum(case when kind = 'refund' then -amount_mad else amount_mad end), 0)
                from rows where kind in ('rental', 'fee', 'refund')),
    'deposits_in_mad', (select coalesce(sum(amount_mad), 0) from rows where kind = 'deposit'),
    'deposits_out_mad', (select coalesce(sum(amount_mad), 0) from rows where kind = 'deposit_refund'),
    'by_method', (
      select coalesce(jsonb_object_agg(method, mad), '{}'::jsonb)
      from (
        select method::text, sum(case when kind in ('refund', 'deposit_refund') then -amount_mad else amount_mad end) as mad
        from rows group by method
      ) m
    )
  );
$$;

revoke execute on function public.payment_totals(date, date, public.payment_method, public.payment_kind, boolean) from public, anon;
grant execute on function public.payment_totals(date, date, public.payment_method, public.payment_kind, boolean)
  to authenticated, service_role;
