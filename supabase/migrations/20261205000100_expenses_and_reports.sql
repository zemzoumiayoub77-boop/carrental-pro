-- =============================================================================
-- CarRental Pro — 0012 Expenses and financial reports
--   - expenses: fuel, maintenance, insurance, taxes… optionally linked to a car
--     written only through record_expense() / void_expense(), managers only,
--     voided (never deleted) with a reason, audited, no card data
--   - financial_report(from, to): revenue, expenses, profit, deposits,
--     per month, per category, per vehicle — managers only
--   - deposits_held(): reservations currently holding a security deposit
-- Additive: no column, table or row is removed.
-- =============================================================================

create type public.expense_category as enum (
  'fuel', 'maintenance', 'repair', 'insurance', 'taxes', 'cleaning', 'rent', 'salaries', 'marketing', 'other'
);

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  spent_on     date not null check (spent_on >= date '2000-01-01'),
  category     public.expense_category not null,
  amount_mad   numeric(10, 2) not null check (amount_mad > 0 and amount_mad <= 1000000),
  method       public.payment_method not null default 'cash',
  vehicle_id   uuid references public.vehicles (id) on delete set null,
  supplier     text check (supplier is null or length(trim(supplier)) between 1 and 120),
  description  text not null check (length(trim(description)) between 2 and 500),
  recorded_by  uuid references public.staff_profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  voided_at    timestamptz,
  voided_by    uuid references public.staff_profiles (id) on delete set null,
  void_reason  text check (void_reason is null or length(trim(void_reason)) between 3 and 300),
  constraint expenses_void_consistent check ((voided_at is null) = (void_reason is null)),
  constraint expenses_no_card_data check (
    not private.contains_card_number(description) and not private.contains_card_number(supplier)
  )
);

create index expenses_spent_on_idx on public.expenses (spent_on desc);
create index expenses_vehicle_idx on public.expenses (vehicle_id) where vehicle_id is not null;

alter table public.expenses enable row level security;

-- Read: managers and owner only (agents do not see the company's costs).
-- Write: only through the functions below (no insert/update/delete grant).
revoke all on public.expenses from anon, authenticated;
grant select on public.expenses to authenticated;
grant all on public.expenses to service_role;
create policy "managers read expenses" on public.expenses
  for select to authenticated using ((select private.is_manager()));

create trigger audit_row_change after insert or update or delete on public.expenses
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- record_expense(p jsonb)
-- -----------------------------------------------------------------------------
create function public.record_expense(p jsonb)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  e        public.expenses;
  v_day    date;
  v_today  date := (now() at time zone 'Africa/Casablanca')::date;
  v_amount numeric;
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_day := (p ->> 'spent_on')::date;
  if v_day is null or v_day > v_today then
    perform private.fail('expense_date_invalid');
  end if;
  v_amount := round((p ->> 'amount_mad')::numeric, 2);
  if v_amount is null or v_amount <= 0 then
    perform private.fail('invalid_amount');
  end if;
  if (p ->> 'vehicle_id') is not null
     and not exists (select 1 from public.vehicles where id = (p ->> 'vehicle_id')::uuid) then
    perform private.fail('vehicle_not_found');
  end if;

  insert into public.expenses (spent_on, category, amount_mad, method, vehicle_id, supplier, description, recorded_by)
  values (
    v_day,
    (p ->> 'category')::public.expense_category,
    v_amount,
    coalesce((p ->> 'method')::public.payment_method, 'cash'),
    (p ->> 'vehicle_id')::uuid,
    nullif(trim(p ->> 'supplier'), ''),
    trim(p ->> 'description'),
    (select auth.uid())
  )
  returning * into e;
  return e;
end;
$$;

-- -----------------------------------------------------------------------------
-- void_expense(id, reason): the expense stays visible, marked as voided.
-- -----------------------------------------------------------------------------
create function public.void_expense(p_expense_id uuid, p_reason text)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.expenses;
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    perform private.fail('reason_required');
  end if;
  select * into e from public.expenses where id = p_expense_id for update;
  if not found then
    perform private.fail('expense_not_found');
  end if;
  if e.voided_at is not null then
    perform private.fail('expense_already_voided');
  end if;
  update public.expenses
     set voided_at = now(), voided_by = (select auth.uid()), void_reason = trim(p_reason)
   where id = p_expense_id
  returning * into e;
  return e;
end;
$$;

revoke execute on function public.record_expense(jsonb), public.void_expense(uuid, text) from public, anon;
grant execute on function public.record_expense(jsonb), public.void_expense(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- financial_report(from, to) — Casablanca calendar days, both included.
--   revenue  = rental + fee payments − refunds (cash basis, voided excluded)
--   deposits are shown apart: they are not revenue
--   expenses = non-voided expenses of the period
--   per vehicle: revenue of its reservations' payments, its expenses
-- -----------------------------------------------------------------------------
create function public.financial_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := p_from::timestamp at time zone 'Africa/Casablanca';
  v_to   timestamptz := (p_to + 1)::timestamp at time zone 'Africa/Casablanca';
  res    jsonb;
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    perform private.fail('invalid_period');
  end if;

  with pay as (
    select p.*, r.vehicle_id,
           date_trunc('month', p.received_at at time zone 'Africa/Casablanca')::date as month,
           case when p.kind = 'refund' then -p.amount_mad
                when p.kind in ('rental', 'fee') then p.amount_mad
                else 0 end as revenue
    from public.payments p
    join public.reservations r on r.id = p.reservation_id
    where p.voided_at is null and p.received_at >= v_from and p.received_at < v_to
  ),
  exp as (
    select e.*, date_trunc('month', e.spent_on)::date as month
    from public.expenses e
    where e.voided_at is null and e.spent_on between p_from and p_to
  ),
  booked as (
    select r.*
    from public.reservations r
    where r.status in ('confirmed', 'active', 'completed')
      and r.start_at >= v_from and r.start_at < v_to
  ),
  months as (
    select generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month')::date as month
  ),
  per_vehicle as (
    select v.id, v.brand || ' ' || v.model || ' ' || v.year as label, v.plate_number,
           coalesce((select sum(b.rental_days) from booked b where b.vehicle_id = v.id), 0) as rental_days,
           coalesce((select sum(revenue) from pay where pay.vehicle_id = v.id), 0) as revenue_mad,
           coalesce((select sum(amount_mad) from exp where exp.vehicle_id = v.id), 0) as expenses_mad
    from public.vehicles v
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'revenue_mad', (select coalesce(sum(revenue), 0) from pay),
    'expenses_mad', (select coalesce(sum(amount_mad), 0) from exp),
    'booked_mad', (select coalesce(sum(total_mad), 0) from booked),
    'bookings', (select count(*) from booked),
    'rental_days', (select coalesce(sum(rental_days), 0) from booked),
    'deposits_in_mad', (select coalesce(sum(amount_mad), 0) from pay where kind = 'deposit'),
    'deposits_out_mad', (select coalesce(sum(amount_mad), 0) from pay where kind = 'deposit_refund'),
    'deposits_held_mad', (select coalesce(sum(s.deposit_held_mad), 0) from public.reservation_payment_summary s),
    'to_collect_mad', (
      select coalesce(sum(s.balance_mad), 0)
      from public.reservation_payment_summary s
      join public.reservations r on r.id = s.reservation_id
      where r.status in ('active', 'completed') and s.balance_mad > 0
    ),
    'monthly', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'month', m.month,
        'revenue_mad', (select coalesce(sum(revenue), 0) from pay where pay.month = m.month),
        'expenses_mad', (select coalesce(sum(amount_mad), 0) from exp where exp.month = m.month)
      ) order by m.month), '[]'::jsonb)
      from months m
    ),
    'by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('category', x.category, 'count', x.n, 'amount_mad', x.mad) order by x.mad desc), '[]'::jsonb)
      from (select category, count(*) as n, sum(amount_mad) as mad from exp group by category) x
    ),
    'by_method', (
      select coalesce(jsonb_object_agg(x.method, x.mad), '{}'::jsonb)
      from (
        select method::text, sum(case when kind in ('refund', 'deposit_refund') then -amount_mad else amount_mad end) as mad
        from pay group by method
      ) x
    ),
    'by_vehicle', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'vehicle_id', pv.id, 'label', pv.label, 'plate', pv.plate_number, 'rental_days', pv.rental_days,
        'revenue_mad', pv.revenue_mad, 'expenses_mad', pv.expenses_mad
      ) order by pv.revenue_mad - pv.expenses_mad desc, pv.label), '[]'::jsonb)
      from per_vehicle pv
      where pv.rental_days > 0 or pv.revenue_mad <> 0 or pv.expenses_mad <> 0
    )
  ) into res;
  return res;
end;
$$;

revoke execute on function public.financial_report(date, date) from public, anon;
grant execute on function public.financial_report(date, date) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Deposits currently held, with what to do next (staff: the agency returns
-- them at the counter). Security invoker: RLS of the caller applies.
-- -----------------------------------------------------------------------------
create view public.deposits_held
with (security_invoker = true)
as
select r.id as reservation_id, r.reference, r.status, r.start_at, r.end_at,
       c.full_name as customer_name, c.phone as customer_phone,
       v.brand || ' ' || v.model || ' ' || v.year as vehicle_label, v.plate_number,
       r.deposit_mad as deposit_expected_mad, s.deposit_held_mad
from public.reservation_payment_summary s
join public.reservations r on r.id = s.reservation_id
join public.customers c on c.id = r.customer_id
join public.vehicles v on v.id = r.vehicle_id
where s.deposit_held_mad > 0;

grant select on public.deposits_held to authenticated, service_role;
