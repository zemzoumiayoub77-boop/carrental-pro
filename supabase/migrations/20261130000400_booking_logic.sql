-- =============================================================================
-- CarRental Pro — 0004 Booking logic: availability, pricing, requests, workflow
--
-- Error convention: business errors are raised with SQLSTATE P0001 and a
-- short machine code as message (e.g. 'vehicle_unavailable'). The app maps
-- each code to a translated message. A double booking surfaces as SQLSTATE
-- 23P01 (exclusion_violation) from availability_blocks.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Internal helpers
-- -----------------------------------------------------------------------------
create function private.settings()
returns public.company_settings
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.company_settings limit 1;
$$;

-- Occupancy range of a rental: [start, end + cleaning buffer)
create function private.block_period(p_start timestamptz, p_end timestamptz)
returns tstzrange
language sql
stable
security definer
set search_path = ''
as $$
  select tstzrange(
    p_start,
    p_end + make_interval(mins => coalesce((select s.buffer_minutes from public.company_settings s), 0)),
    '[)'
  );
$$;

-- Number of billable 24h periods, with a grace period for late returns.
create function private.rental_days(p_start timestamptz, p_end timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    1,
    ceil(
      (extract(epoch from (p_end - p_start))
        - coalesce((select s.grace_minutes from public.company_settings s), 0) * 60) / 86400.0
    )::integer
  );
$$;

create function private.fail(code text, detail text default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%', code using errcode = 'P0001', detail = coalesce(detail, '');
end;
$$;

-- -----------------------------------------------------------------------------
-- Availability (safe to expose publicly: returns no customer data)
-- -----------------------------------------------------------------------------
create function public.is_vehicle_available(
  p_vehicle_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_ignore_reservation_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_end_at > p_start_at
     and not exists (
       select 1
       from public.availability_blocks b
       where b.vehicle_id = p_vehicle_id
         and b.period && private.block_period(p_start_at, p_end_at)
         and (p_ignore_reservation_id is null or b.reservation_id is distinct from p_ignore_reservation_id)
     );
$$;

create function public.get_vehicle_busy_ranges(
  p_vehicle_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select lower(b.period), upper(b.period)
  from public.availability_blocks b
  join public.vehicles v on v.id = b.vehicle_id
  where b.vehicle_id = p_vehicle_id
    and p_to > p_from
    and p_to - p_from <= interval '400 days'
    and b.period && tstzrange(p_from, p_to, '[)')
    and v.deleted_at is null
    and (v.is_published or private.is_staff())
  order by lower(b.period);
$$;

create function public.search_available_vehicles(p_start_at timestamptz, p_end_at timestamptz)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select v.id
  from public.vehicles v
  where v.deleted_at is null
    and v.is_published
    and v.status = 'active'
    and public.is_vehicle_available(v.id, p_start_at, p_end_at);
$$;

-- -----------------------------------------------------------------------------
-- Pricing — the only source of truth for prices. The client never sends one.
-- p_extras: [{"extra_id": "<uuid>", "quantity": 1}, ...]
-- -----------------------------------------------------------------------------
create function public.quote_reservation(
  p_vehicle_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_pickup_location_id uuid,
  p_return_location_id uuid,
  p_extras jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s              public.company_settings;
  v              public.vehicles;
  pickup         public.locations;
  dropoff        public.locations;
  ex             public.extras;
  item           jsonb;
  v_days         integer;
  v_local_start  date;
  v_subtotal     numeric(10, 2);
  v_min_days     integer;
  v_pct          numeric(5, 2);
  v_discount     numeric(10, 2) := 0;
  v_extras_total numeric(10, 2) := 0;
  v_extras_lines jsonb := '[]'::jsonb;
  v_qty          integer;
  v_line         numeric(10, 2);
  v_fees         numeric(10, 2);
begin
  if p_start_at is null or p_end_at is null or p_end_at <= p_start_at then
    perform private.fail('invalid_period');
  end if;

  s := private.settings();

  select * into v from public.vehicles where id = p_vehicle_id and deleted_at is null;
  if not found or (not private.is_staff() and (not v.is_published or v.status <> 'active')) then
    perform private.fail('vehicle_not_found');
  end if;

  select * into pickup from public.locations where id = p_pickup_location_id and is_active;
  if not found then perform private.fail('location_not_found'); end if;
  select * into dropoff from public.locations where id = p_return_location_id and is_active;
  if not found then perform private.fail('location_not_found'); end if;

  v_days := private.rental_days(p_start_at, p_end_at);
  if v_days < s.min_rental_days then perform private.fail('min_days', s.min_rental_days::text); end if;
  if v_days > s.max_rental_days then perform private.fail('max_days', s.max_rental_days::text); end if;

  -- Daily price: vehicle season > category season > base price, per calendar day
  -- in the company's timezone (Africa/Casablanca).
  v_local_start := (p_start_at at time zone s.timezone)::date;
  select sum(x.rate), max(x.min_days)
    into v_subtotal, v_min_days
  from (
    select
      case
        when vr.id is not null then
          coalesce(vr.daily_rate_mad, round(v.base_daily_rate_mad * (1 + vr.adjustment_percent / 100), 2))
        when cr.id is not null then
          coalesce(cr.daily_rate_mad, round(v.base_daily_rate_mad * (1 + cr.adjustment_percent / 100), 2))
        else v.base_daily_rate_mad
      end as rate,
      coalesce(vr.min_days, cr.min_days, 1) as min_days
    from generate_series(0, v_days - 1) as g(i)
    left join public.seasonal_rates vr
      on vr.vehicle_id = v.id and vr.period @> (v_local_start + g.i)
    left join public.seasonal_rates cr
      on cr.category_id = v.category_id and cr.period @> (v_local_start + g.i)
  ) x;

  if v_days < v_min_days then perform private.fail('min_days_season', v_min_days::text); end if;

  select d.percent into v_pct
  from public.duration_discounts d
  where d.min_days <= v_days
  order by d.min_days desc
  limit 1;
  v_discount := round(v_subtotal * coalesce(v_pct, 0) / 100, 2);

  -- Extras
  if p_extras is null then p_extras := '[]'::jsonb; end if;
  if jsonb_typeof(p_extras) <> 'array' or jsonb_array_length(p_extras) > 20 then
    perform private.fail('invalid_extras');
  end if;
  if (select count(*) from jsonb_array_elements(p_extras))
     <> (select count(distinct e ->> 'extra_id') from jsonb_array_elements(p_extras) e) then
    perform private.fail('invalid_extras');
  end if;

  for item in select * from jsonb_array_elements(p_extras) loop
    select * into ex from public.extras where id = (item ->> 'extra_id')::uuid and is_active;
    if not found then perform private.fail('invalid_extras'); end if;
    v_qty := coalesce((item ->> 'quantity')::integer, 1);
    if v_qty < 1 or v_qty > ex.max_quantity then perform private.fail('invalid_extras'); end if;
    v_line := ex.price_mad * v_qty * (case ex.pricing when 'per_day' then v_days else 1 end);
    v_extras_total := v_extras_total + v_line;
    v_extras_lines := v_extras_lines || jsonb_build_object(
      'extra_id', ex.id, 'code', ex.code, 'name', ex.name, 'pricing', ex.pricing,
      'quantity', v_qty, 'unit_price_mad', ex.price_mad, 'total_mad', v_line
    );
  end loop;

  v_fees := pickup.pickup_fee_mad + dropoff.return_fee_mad;

  return jsonb_build_object(
    'vehicle_id', v.id,
    'start_at', p_start_at,
    'end_at', p_end_at,
    'rental_days', v_days,
    'daily_rate_mad', round(v_subtotal / v_days, 2),
    'subtotal_mad', v_subtotal,
    'discount_percent', coalesce(v_pct, 0),
    'discount_mad', v_discount,
    'extras', v_extras_lines,
    'extras_total_mad', v_extras_total,
    'fees_mad', v_fees,
    'total_mad', v_subtotal - v_discount + v_extras_total + v_fees,
    'deposit_mad', v.deposit_mad,
    'currency', 'MAD'
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Internal: persist a reservation + extras + first history entry from a quote
-- -----------------------------------------------------------------------------
create function private.insert_reservation(
  p_customer_id uuid,
  p_quote jsonb,
  p_pickup_location_id uuid,
  p_return_location_id uuid,
  p_source public.reservation_source,
  p_locale text,
  p_customer_message text,
  p_flight_number text,
  p_internal_notes text,
  p_created_by uuid
)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reservations;
begin
  insert into public.reservations (
    customer_id, vehicle_id, pickup_location_id, return_location_id, start_at, end_at,
    status, source, rental_days, daily_rate_mad, subtotal_mad, extras_total_mad, fees_mad,
    discount_mad, total_mad, deposit_mad, customer_message, flight_number, internal_notes,
    locale, created_by
  ) values (
    p_customer_id,
    (p_quote ->> 'vehicle_id')::uuid,
    p_pickup_location_id,
    p_return_location_id,
    (p_quote ->> 'start_at')::timestamptz,
    (p_quote ->> 'end_at')::timestamptz,
    'pending',
    p_source,
    (p_quote ->> 'rental_days')::integer,
    (p_quote ->> 'daily_rate_mad')::numeric,
    (p_quote ->> 'subtotal_mad')::numeric,
    (p_quote ->> 'extras_total_mad')::numeric,
    (p_quote ->> 'fees_mad')::numeric,
    (p_quote ->> 'discount_mad')::numeric,
    (p_quote ->> 'total_mad')::numeric,
    (p_quote ->> 'deposit_mad')::numeric,
    nullif(trim(p_customer_message), ''),
    nullif(upper(trim(p_flight_number)), ''),
    nullif(trim(p_internal_notes), ''),
    coalesce(p_locale, 'fr'),
    p_created_by
  )
  returning * into r;

  insert into public.reservation_extras (reservation_id, extra_id, quantity, unit_price_mad, total_mad)
  select r.id, (e ->> 'extra_id')::uuid, (e ->> 'quantity')::smallint,
         (e ->> 'unit_price_mad')::numeric, (e ->> 'total_mad')::numeric
  from jsonb_array_elements(p_quote -> 'extras') e;

  insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by)
  values (r.id, null, 'pending', p_created_by);

  return r;
end;
$$;

-- -----------------------------------------------------------------------------
-- Public reservation request — callable ONLY by the server (service role),
-- after it has validated input (Zod), verified the captcha and rate limits.
-- -----------------------------------------------------------------------------
create function public.submit_reservation_request(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s            public.company_settings;
  v            public.vehicles;
  r            public.reservations;
  v_quote      jsonb;
  v_customer   jsonb := p -> 'customer';
  v_start      timestamptz := (p ->> 'start_at')::timestamptz;
  v_end        timestamptz := (p ->> 'end_at')::timestamptz;
  v_vehicle_id uuid := (p ->> 'vehicle_id')::uuid;
  v_dob        date := nullif(v_customer ->> 'date_of_birth', '')::date;
  v_license_on date := nullif(v_customer ->> 'license_issued_on', '')::date;
  v_locale     text := coalesce(nullif(p ->> 'locale', ''), 'fr');
  v_start_day  date;
  v_customer_id uuid;
  v_pending    integer;
begin
  s := private.settings();

  if coalesce((p ->> 'consent')::boolean, false) is not true then
    perform private.fail('consent_required');
  end if;
  if v_start < now() + make_interval(hours => s.min_notice_hours) then
    perform private.fail('too_short_notice', s.min_notice_hours::text);
  end if;
  if v_start > now() + interval '18 months' then
    perform private.fail('too_far_in_future');
  end if;

  v_quote := public.quote_reservation(
    v_vehicle_id, v_start, v_end,
    (p ->> 'pickup_location_id')::uuid, (p ->> 'return_location_id')::uuid,
    coalesce(p -> 'extras', '[]'::jsonb)
  );

  select * into v from public.vehicles where id = v_vehicle_id;
  v_start_day := (v_start at time zone s.timezone)::date;

  if v_dob is null then perform private.fail('date_of_birth_required'); end if;
  if extract(year from age(v_start_day, v_dob)) < v.min_driver_age then
    perform private.fail('driver_too_young', v.min_driver_age::text);
  end if;
  if v_license_on is not null
     and extract(year from age(v_start_day, v_license_on)) < v.min_license_years then
    perform private.fail('license_too_recent', v.min_license_years::text);
  end if;

  if not public.is_vehicle_available(v_vehicle_id, v_start, v_end) then
    perform private.fail('vehicle_unavailable');
  end if;

  -- Find-or-create the customer by phone. Existing staff-curated data is
  -- never overwritten by website input; only empty fields are filled.
  insert into public.customers as c (
    full_name, phone, email, whatsapp, date_of_birth, nationality,
    driver_license_number, license_issued_on, preferred_locale, consent_at
  ) values (
    trim(v_customer ->> 'full_name'),
    v_customer ->> 'phone',
    nullif(lower(trim(v_customer ->> 'email')), ''),
    nullif(v_customer ->> 'whatsapp', ''),
    v_dob,
    nullif(trim(v_customer ->> 'nationality'), ''),
    nullif(trim(v_customer ->> 'driver_license_number'), ''),
    v_license_on,
    v_locale,
    now()
  )
  on conflict (phone) do update set
    email                 = coalesce(c.email, excluded.email),
    whatsapp              = coalesce(c.whatsapp, excluded.whatsapp),
    date_of_birth         = coalesce(c.date_of_birth, excluded.date_of_birth),
    nationality           = coalesce(c.nationality, excluded.nationality),
    driver_license_number = coalesce(c.driver_license_number, excluded.driver_license_number),
    license_issued_on     = coalesce(c.license_issued_on, excluded.license_issued_on),
    preferred_locale      = excluded.preferred_locale,
    consent_at            = excluded.consent_at
  returning c.id into v_customer_id;

  select count(*) into v_pending
  from public.reservations
  where customer_id = v_customer_id and status = 'pending';
  if v_pending >= s.max_pending_per_customer then
    perform private.fail('too_many_pending');
  end if;

  r := private.insert_reservation(
    v_customer_id, v_quote,
    (p ->> 'pickup_location_id')::uuid, (p ->> 'return_location_id')::uuid,
    'website', v_locale, p ->> 'message', p ->> 'flight_number', null, null
  );

  return jsonb_build_object('id', r.id, 'reference', r.reference, 'total_mad', r.total_mad);
end;
$$;

-- -----------------------------------------------------------------------------
-- Reservation workflow (state machine). The ONLY way status changes.
--   pending   → confirmed | rejected | cancelled
--   confirmed → active | cancelled | no_show
--   active    → completed
-- Confirming inserts the availability block → the exclusion constraint makes
-- a double booking impossible even if two people click "Approve" together.
-- -----------------------------------------------------------------------------
create function public.transition_reservation(
  p_reservation_id uuid,
  p_to_status public.reservation_status,
  p_note text default null
)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  r       public.reservations;
  v_uid   uuid := (select auth.uid());
  v_ok    boolean;
  v_from  public.reservation_status;
  v_note  text := nullif(trim(p_note), '');
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into r from public.reservations where id = p_reservation_id for update;
  if not found then perform private.fail('reservation_not_found'); end if;
  v_from := r.status;

  v_ok := case r.status
    when 'pending'   then p_to_status in ('confirmed', 'rejected', 'cancelled')
    when 'confirmed' then p_to_status in ('active', 'cancelled', 'no_show')
    when 'active'    then p_to_status = 'completed'
    else false
  end;
  if not v_ok then
    perform private.fail('invalid_transition', r.status::text || '->' || p_to_status::text);
  end if;

  case p_to_status
    when 'confirmed' then
      if r.end_at <= now() then perform private.fail('reservation_in_past'); end if;
      insert into public.availability_blocks (vehicle_id, period, kind, reservation_id, created_by)
      values (r.vehicle_id, private.block_period(r.start_at, r.end_at), 'reservation', r.id, v_uid);
      update public.reservations
        set status = 'confirmed', decided_by = v_uid, decided_at = now()
        where id = r.id returning * into r;

    when 'rejected' then
      if v_note is null then perform private.fail('reason_required'); end if;
      update public.reservations
        set status = 'rejected', rejection_reason = v_note, decided_by = v_uid, decided_at = now()
        where id = r.id returning * into r;

    when 'cancelled', 'no_show' then
      delete from public.availability_blocks where reservation_id = r.id;
      update public.reservations
        set status = p_to_status,
            decided_by = coalesce(decided_by, v_uid),
            decided_at = coalesce(decided_at, now())
        where id = r.id returning * into r;

    when 'active' then
      update public.reservations
        set status = 'active', picked_up_at = now()
        where id = r.id returning * into r;

    when 'completed' then
      -- Early return frees the car (keeps the cleaning buffer).
      if now() < r.end_at then
        update public.availability_blocks
          set period = private.block_period(r.start_at, greatest(now(), r.start_at + interval '1 minute'))
          where reservation_id = r.id;
      end if;
      update public.reservations
        set status = 'completed', returned_at = now()
        where id = r.id returning * into r;
  end case;

  insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, note)
  values (r.id, v_from, p_to_status, v_uid, v_note);

  return r;
end;
$$;

-- -----------------------------------------------------------------------------
-- Staff-created reservation (phone / WhatsApp / walk-in).
-- p: { customer_id? | customer{full_name, phone, email?}, vehicle_id, start_at,
--      end_at, pickup_location_id, return_location_id, extras?, source,
--      internal_notes?, flight_number?, confirm? }
-- -----------------------------------------------------------------------------
create function public.create_admin_reservation(p jsonb)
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
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_source = 'website' then perform private.fail('invalid_source'); end if;

  v_quote := public.quote_reservation(
    (p ->> 'vehicle_id')::uuid, (p ->> 'start_at')::timestamptz, (p ->> 'end_at')::timestamptz,
    (p ->> 'pickup_location_id')::uuid, (p ->> 'return_location_id')::uuid,
    coalesce(p -> 'extras', '[]'::jsonb)
  );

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
-- Team management (owner only). Prevents locking the company out.
-- -----------------------------------------------------------------------------
create function public.admin_update_staff(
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

  update public.staff_profiles
    set role = p_role, is_active = p_is_active
    where id = p_staff_id
    returning * into sp;
  return sp;
end;
$$;

-- -----------------------------------------------------------------------------
-- Server-only utilities
-- -----------------------------------------------------------------------------

-- Fixed-window rate limiter. Returns true when the call is allowed.
create function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = rl.hits + 1
  returning rl.hits into v_hits;

  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;

  return v_hits <= p_max;
end;
$$;

-- Public status lookup: requires reference AND phone; returns minimal data.
create function public.lookup_reservation(p_reference text, p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'reference', r.reference,
    'status', r.status,
    'start_at', r.start_at,
    'end_at', r.end_at,
    'vehicle', v.brand || ' ' || v.model,
    'total_mad', r.total_mad,
    'first_name', split_part(c.full_name, ' ', 1)
  )
  from public.reservations r
  join public.customers c on c.id = r.customer_id
  join public.vehicles v on v.id = r.vehicle_id
  where r.reference = upper(trim(p_reference)) and c.phone = p_phone;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges: nothing is executable unless granted here.
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_vehicle_available(uuid, timestamptz, timestamptz, uuid),
  public.get_vehicle_busy_ranges(uuid, timestamptz, timestamptz),
  public.search_available_vehicles(timestamptz, timestamptz),
  public.quote_reservation(uuid, timestamptz, timestamptz, uuid, uuid, jsonb)
to anon, authenticated;

grant execute on function
  public.transition_reservation(uuid, public.reservation_status, text),
  public.create_admin_reservation(jsonb),
  public.admin_update_staff(uuid, public.staff_role, boolean)
to authenticated;

grant execute on all functions in schema public to service_role;
grant execute on all functions in schema private to service_role;
grant execute on function
  private.settings(), private.block_period(timestamptz, timestamptz),
  private.rental_days(timestamptz, timestamptz), private.fail(text, text)
to anon, authenticated;
