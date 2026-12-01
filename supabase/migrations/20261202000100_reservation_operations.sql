-- =============================================================================
-- CarRental Pro — 0008 Reservation operations (Phase 5)
--   - staff bookings: optional agreed daily rate / discount (owner & manager)
--   - moving a reservation's dates (pending or confirmed), atomically
--   - maintenance blocks get an explicit reason
-- Existing data is untouched; functions are replaced in place.
-- =============================================================================

alter table public.availability_blocks
  add column if not exists reason text check (reason is null or length(trim(reason)) between 1 and 200);

-- -----------------------------------------------------------------------------
-- Staff-created reservation.
-- p: { customer_id? | customer{full_name, phone, email?}, vehicle_id, start_at,
--      end_at, pickup_location_id, return_location_id, extras?, source,
--      internal_notes?, flight_number?, confirm?,
--      daily_rate_mad?   agreed price per day        (owner/manager only)
--      discount_mad?     agreed discount amount       (owner/manager only) }
-- Same availability rules as the website: confirming inserts the block and the
-- exclusion constraint refuses any overlap.
-- -----------------------------------------------------------------------------
create or replace function public.create_admin_reservation(p jsonb)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  r             public.reservations;
  v_quote       jsonb;
  v_customer_id uuid := nullif(p ->> 'customer_id', '')::uuid;
  v_uid         uuid := (select auth.uid());
  v_source      public.reservation_source := coalesce(nullif(p ->> 'source', ''), 'admin')::public.reservation_source;
  v_rate        numeric := nullif(p ->> 'daily_rate_mad', '')::numeric;
  v_discount    numeric := nullif(p ->> 'discount_mad', '')::numeric;
  v_days        integer;
  v_subtotal    numeric;
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_source = 'website' then perform private.fail('invalid_source'); end if;
  if (v_rate is not null or v_discount is not null) and not private.is_manager() then
    perform private.fail('price_override_forbidden');
  end if;
  if v_rate is not null and (v_rate <= 0 or v_rate > 1000000) then perform private.fail('invalid_price'); end if;
  if v_discount is not null and v_discount < 0 then perform private.fail('invalid_price'); end if;

  v_quote := public.quote_reservation(
    (p ->> 'vehicle_id')::uuid, (p ->> 'start_at')::timestamptz, (p ->> 'end_at')::timestamptz,
    (p ->> 'pickup_location_id')::uuid, (p ->> 'return_location_id')::uuid,
    coalesce(p -> 'extras', '[]'::jsonb)
  );

  -- Agreed price replaces the catalogue price, transparently recorded in the snapshot.
  if v_rate is not null or v_discount is not null then
    v_days := (v_quote ->> 'rental_days')::integer;
    v_subtotal := coalesce(v_rate * v_days, (v_quote ->> 'subtotal_mad')::numeric);
    v_discount := coalesce(v_discount, case when v_rate is null then (v_quote ->> 'discount_mad')::numeric else 0 end);
    if v_discount > v_subtotal then perform private.fail('invalid_price'); end if;
    v_quote := v_quote || jsonb_build_object(
      'daily_rate_mad', round(v_subtotal / v_days, 2),
      'subtotal_mad', v_subtotal,
      'discount_mad', v_discount,
      'total_mad', v_subtotal - v_discount
                   + (v_quote ->> 'extras_total_mad')::numeric + (v_quote ->> 'fees_mad')::numeric
    );
  end if;

  if v_customer_id is null then
    insert into public.customers as c (full_name, phone, email)
    values (
      trim(p -> 'customer' ->> 'full_name'),
      p -> 'customer' ->> 'phone',
      nullif(lower(trim(p -> 'customer' ->> 'email')), '')
    )
    on conflict (phone) do update set email = coalesce(c.email, excluded.email)
    returning c.id into v_customer_id;
  elsif not exists (select 1 from public.customers where id = v_customer_id) then
    perform private.fail('customer_not_found');
  end if;

  r := private.insert_reservation(
    v_customer_id, v_quote,
    (p ->> 'pickup_location_id')::uuid, (p ->> 'return_location_id')::uuid,
    v_source, coalesce(nullif(p ->> 'locale', ''), 'fr'), null,
    p ->> 'flight_number', p ->> 'internal_notes', v_uid
  );

  if coalesce((p ->> 'confirm')::boolean, false) then
    r := public.transition_reservation(r.id, 'confirmed', null);
  end if;

  return r;
end;
$$;

-- -----------------------------------------------------------------------------
-- Move a pending or confirmed reservation to new dates.
-- Keeps the agreed daily rate and extras; recomputes days and totals.
-- For a confirmed reservation the availability block moves in the same
-- transaction: an overlap raises 23P01 and nothing changes.
-- -----------------------------------------------------------------------------
create function public.reschedule_reservation(
  p_reservation_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz
)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  r          public.reservations;
  v_days     integer;
  v_subtotal numeric;
  v_extras   numeric;
  v_discount numeric;
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_start_at is null or p_end_at is null or p_end_at <= p_start_at then
    perform private.fail('invalid_period');
  end if;

  select * into r from public.reservations where id = p_reservation_id for update;
  if not found then perform private.fail('reservation_not_found'); end if;
  if r.status not in ('pending', 'confirmed') then
    perform private.fail('invalid_transition', r.status::text || '->reschedule');
  end if;
  if p_end_at <= now() then perform private.fail('reservation_in_past'); end if;

  v_days := private.rental_days(p_start_at, p_end_at);
  v_subtotal := r.daily_rate_mad * v_days;

  update public.reservation_extras re
  set total_mad = re.unit_price_mad * re.quantity * (case e.pricing when 'per_day' then v_days else 1 end)
  from public.extras e
  where e.id = re.extra_id and re.reservation_id = r.id;

  select coalesce(sum(total_mad), 0) into v_extras from public.reservation_extras where reservation_id = r.id;
  v_discount := least(r.discount_mad, v_subtotal);

  if r.status = 'confirmed' then
    update public.availability_blocks
    set period = private.block_period(p_start_at, p_end_at)
    where reservation_id = r.id;
  end if;

  update public.reservations
  set start_at = p_start_at,
      end_at = p_end_at,
      rental_days = v_days,
      subtotal_mad = v_subtotal,
      extras_total_mad = v_extras,
      discount_mad = v_discount,
      total_mad = v_subtotal - v_discount + v_extras + fees_mad
  where id = r.id
  returning * into r;

  return r;
end;
$$;

revoke execute on function public.reschedule_reservation(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.reschedule_reservation(uuid, timestamptz, timestamptz) to authenticated, service_role;
