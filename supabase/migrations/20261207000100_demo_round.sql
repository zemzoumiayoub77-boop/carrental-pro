-- =============================================================================
-- Owner demo round
--   1. agencies + agency_id on the main tables (single agency today; ready to
--      sell the system to other agencies later — no multi-agency UI yet)
--   2. vehicles: included km, optional long-rental price, papers and service dates
--   3. company settings: legal identifiers, logo, stamp, contract terms
--   4. payments: cheque
--   5. customer documents: front / back side
--   6. rental contracts (numbering, departure/return state, damages, photos,
--      signature, expiring share link)
--   7. vehicle alerts (papers and oil change) for the dashboard
--   8. public fleet status (available / rented until / maintenance)
--   9. pricing: per-vehicle long-rental price
-- Nothing is deleted; every change is additive.
-- =============================================================================

-- 1. Agencies -----------------------------------------------------------------
create table public.agencies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 120),
  created_at timestamptz not null default now()
);
insert into public.agencies (id, name) values ('00000000-0000-4000-8000-00000000a001', 'Hidaya Prestige Car');

alter table public.agencies enable row level security;
create policy "staff read agencies" on public.agencies
  for select to authenticated using ((select private.is_staff()));
grant select on public.agencies to authenticated;
grant all on public.agencies to service_role;

do $$
declare
  t text;
begin
  foreach t in array array['vehicles', 'customers', 'reservations', 'payments', 'company_settings'] loop
    execute format(
      'alter table public.%I add column agency_id uuid not null default %L references public.agencies (id)',
      t, '00000000-0000-4000-8000-00000000a001');
    execute format('create index %I on public.%I (agency_id)', t || '_agency_id_idx', t);
  end loop;
end
$$;

-- 2. Vehicles -------------------------------------------------------------------
alter table public.vehicles
  add column included_km_per_day        integer check (included_km_per_day between 1 and 5000),
  add column long_rental_min_days       integer check (long_rental_min_days between 2 and 365),
  add column long_rental_daily_rate_mad numeric(10, 2) check (long_rental_daily_rate_mad > 0),
  add column insurance_expires_on       date,
  add column inspection_due_on          date,
  add column vignette_expires_on        date,
  add column registration_expires_on    date,
  add column oil_change_due_on          date,
  add column oil_change_due_km          integer check (oil_change_due_km between 0 and 2000000),
  add constraint vehicles_long_rental_pair
    check ((long_rental_min_days is null) = (long_rental_daily_rate_mad is null));

-- Public: pricing details only (papers and service dates stay private).
grant select (included_km_per_day, long_rental_min_days, long_rental_daily_rate_mad) on public.vehicles to anon;

-- 3. Company settings -----------------------------------------------------------
alter table public.company_settings
  add column legal_rc       text not null default '' check (char_length(legal_rc) <= 40),
  add column legal_ice      text not null default '' check (char_length(legal_ice) <= 40),
  add column legal_if       text not null default '' check (char_length(legal_if) <= 40),
  add column legal_patente  text not null default '' check (char_length(legal_patente) <= 40),
  add column logo_path      text check (char_length(logo_path) <= 200),
  add column stamp_path     text check (char_length(stamp_path) <= 200),
  add column contract_prefix text not null default 'HPC' check (contract_prefix ~ '^[A-Z]{2,6}$'),
  add column contract_terms jsonb not null default '{}'::jsonb
    check (jsonb_typeof(contract_terms) = 'object' and octet_length(contract_terms::text) <= 40000);

-- 4. Payments: cheque -----------------------------------------------------------
alter type public.payment_method add value if not exists 'cheque';

-- 5. Customer documents: side ---------------------------------------------------
alter table public.customer_documents
  add column side text check (side in ('front', 'back'));

-- 6. Contracts ------------------------------------------------------------------
create table public.contract_counters (
  year integer primary key,
  last integer not null default 0
);
alter table public.contract_counters enable row level security;
grant all on public.contract_counters to service_role;

create table public.contracts (
  id               uuid primary key default gen_random_uuid(),
  agency_id        uuid not null default '00000000-0000-4000-8000-00000000a001' references public.agencies (id),
  reservation_id   uuid not null unique references public.reservations (id) on delete restrict,
  number           text not null unique,
  second_driver    jsonb not null default '{}'::jsonb
    check (jsonb_typeof(second_driver) = 'object' and octet_length(second_driver::text) <= 4000),
  mileage_out      integer check (mileage_out between 0 and 2000000),
  fuel_out         smallint check (fuel_out between 0 and 8),
  mileage_in       integer check (mileage_in between 0 and 2000000),
  fuel_in          smallint check (fuel_in between 0 and 8),
  damages          jsonb not null default '[]'::jsonb
    check (jsonb_typeof(damages) = 'array' and jsonb_array_length(damages) <= 40),
  notes            text check (char_length(notes) <= 2000),
  photos           text[] not null default '{}' check (cardinality(photos) <= 8),
  signature_path   text check (char_length(signature_path) <= 200),
  signer_name      text check (char_length(signer_name) <= 120),
  signed_at        timestamptz,
  share_token_hash bytea unique,
  share_expires_at timestamptz,
  created_by       uuid references public.staff_profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint contracts_signature_pair check ((signature_path is null) = (signed_at is null)),
  constraint contracts_return_after_out check (mileage_in is null or mileage_out is null or mileage_in >= mileage_out)
);
create index contracts_agency_id_idx on public.contracts (agency_id);

alter table public.contracts enable row level security;
create policy "staff read contracts" on public.contracts
  for select to authenticated using ((select private.is_staff()));
create policy "staff update contracts" on public.contracts
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
grant select on public.contracts to authenticated;
grant update (second_driver, mileage_out, fuel_out, mileage_in, fuel_in, damages, notes, photos,
              signature_path, signer_name, signed_at) on public.contracts to authenticated;
grant all on public.contracts to service_role;

create trigger set_updated_at before update on public.contracts
  for each row execute function private.set_updated_at();
create trigger audit_row_change after insert or update or delete on public.contracts
  for each row execute function private.audit_row_change();

-- Once signed, what the customer signed cannot change (only the return fields).
create function private.contracts_lock_signed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.signed_at is not null and (
       new.second_driver is distinct from old.second_driver
    or new.mileage_out   is distinct from old.mileage_out
    or new.fuel_out      is distinct from old.fuel_out
    or new.damages       is distinct from old.damages
    or new.photos        is distinct from old.photos
    or new.signature_path is distinct from old.signature_path
    or new.signer_name   is distinct from old.signer_name
    or new.signed_at     is distinct from old.signed_at) then
    perform private.fail('contract_signed');
  end if;
  return new;
end;
$$;
create trigger contracts_lock_signed before update on public.contracts
  for each row execute function private.contracts_lock_signed();

-- Creates the contract of a confirmed / ongoing / completed reservation
-- (idempotent: returns the existing one). Number: PREFIX-YYYY-NNNN.
create function public.create_contract(p_reservation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r        public.reservations;
  v_id     uuid;
  v_year   integer;
  v_seq    integer;
  v_prefix text;
  v_km     integer;
begin
  if not private.is_staff() then perform private.fail('forbidden'); end if;
  select * into r from public.reservations where id = p_reservation_id;
  if not found then perform private.fail('reservation_not_found'); end if;
  select id into v_id from public.contracts where reservation_id = r.id;
  if v_id is not null then return v_id; end if;
  if r.status not in ('confirmed', 'active', 'completed') then perform private.fail('reservation_not_confirmed'); end if;

  v_year := extract(year from (now() at time zone 'Africa/Casablanca'))::integer;
  insert into public.contract_counters (year, last) values (v_year, 1)
  on conflict (year) do update set last = public.contract_counters.last + 1
  returning last into v_seq;
  select contract_prefix into v_prefix from public.company_settings;
  select mileage_km into v_km from public.vehicles where id = r.vehicle_id;

  insert into public.contracts (reservation_id, number, mileage_out, fuel_out, agency_id)
  values (r.id, format('%s-%s-%s', coalesce(v_prefix, 'HPC'), v_year, lpad(v_seq::text, 4, '0')), v_km, 8, r.agency_id)
  returning id into v_id;
  return v_id;
end;
$$;

-- Share link for the customer (WhatsApp): random token, only its hash is stored, 7 days.
create function public.create_contract_share(p_contract_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not private.is_staff() then perform private.fail('forbidden'); end if;
  v_token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  update public.contracts
     set share_token_hash = private.review_token_hash(v_token),
         share_expires_at = now() + interval '7 days'
   where id = p_contract_id;
  if not found then perform private.fail('contract_not_found'); end if;
  return v_token;
end;
$$;

-- Resolves a share token (anonymous): the contract id, or null when invalid / expired.
create function public.contract_id_by_token(p_token text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.contracts c
  where p_token ~ '^[A-Za-z0-9_-]{20,100}$'
    and c.share_token_hash = private.review_token_hash(p_token)
    and c.share_expires_at > now();
$$;

revoke all on function public.create_contract(uuid), public.create_contract_share(uuid),
  public.contract_id_by_token(text) from public, anon, authenticated;
grant execute on function public.create_contract(uuid), public.create_contract_share(uuid) to authenticated;
grant execute on function public.contract_id_by_token(text) to anon, authenticated;
grant execute on function public.create_contract(uuid), public.create_contract_share(uuid),
  public.contract_id_by_token(text) to service_role;

-- Storage: contract files (signatures, departure photos, agency stamp) — private.
-- Agency logo — public bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('contract-files', 'contract-files', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('agency-assets', 'agency-assets', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "staff read contract files" on storage.objects
  for select to authenticated using (bucket_id = 'contract-files' and (select private.is_staff()));
create policy "staff upload contract files" on storage.objects
  for insert to authenticated with check (bucket_id = 'contract-files' and (select private.is_staff()));
create policy "managers delete contract files" on storage.objects
  for delete to authenticated using (bucket_id = 'contract-files' and (select private.is_manager()));

create policy "owner uploads agency assets" on storage.objects
  for insert to authenticated with check (bucket_id = 'agency-assets' and (select private.is_owner()));
create policy "owner deletes agency assets" on storage.objects
  for delete to authenticated using (bucket_id = 'agency-assets' and (select private.is_owner()));

-- 7. Vehicle alerts -----------------------------------------------------------
-- Papers expiring within 30 days (or past) and oil change by date or within 1,000 km.
create function public.vehicle_alerts()
returns table (
  vehicle_id uuid, brand text, model text, plate_number text,
  kind text, due_on date, due_km integer, mileage_km integer, days_left integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with today as (select (now() at time zone 'Africa/Casablanca')::date as d),
  items as (
    select v.id, v.brand, v.model, v.plate_number, v.mileage_km, x.kind, x.due_on, x.due_km
    from public.vehicles v
    cross join lateral (values
      ('insurance',    v.insurance_expires_on,    null::integer),
      ('inspection',   v.inspection_due_on,       null),
      ('vignette',     v.vignette_expires_on,     null),
      ('registration', v.registration_expires_on, null),
      ('oil_change',   v.oil_change_due_on,       v.oil_change_due_km)
    ) as x(kind, due_on, due_km)
    where v.deleted_at is null and private.is_staff()
  )
  select i.id, i.brand, i.model, i.plate_number, i.kind, i.due_on, i.due_km, i.mileage_km,
         case when i.due_on is null then null else i.due_on - (select d from today) end
  from items i
  where (i.due_on is not null and i.due_on <= (select d from today) + 30)
     or (i.due_km is not null and i.mileage_km >= i.due_km - 1000)
  order by least(coalesce(i.due_on - (select d from today), 99999),
                 case when i.due_km is null then 99999 when i.mileage_km >= i.due_km then -1 else 0 end),
           i.brand, i.model;
$$;
revoke all on function public.vehicle_alerts() from public, anon;
grant execute on function public.vehicle_alerts() to authenticated, service_role;

-- 8. Public fleet status --------------------------------------------------------
create function public.public_fleet_status()
returns table (vehicle_id uuid, state text, until timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id,
         case
           when v.status = 'maintenance' or m.until is not null then 'maintenance'
           when r.until is not null then 'rented'
           else 'available'
         end,
         case when v.status = 'maintenance' then m.until else coalesce(m.until, r.until) end
  from public.vehicles v
  left join lateral (
    select max(upper(b.period)) as until from public.availability_blocks b
    where b.vehicle_id = v.id and b.kind <> 'reservation' and b.period @> now()
  ) m on true
  left join lateral (
    select max(res.end_at) as until
    from public.availability_blocks b
    join public.reservations res on res.id = b.reservation_id
    where b.vehicle_id = v.id and b.kind = 'reservation' and b.period @> now()
  ) r on true
  where v.deleted_at is null and v.is_published;
$$;
revoke all on function public.public_fleet_status() from public;
grant execute on function public.public_fleet_status() to anon, authenticated, service_role;

-- 9. Pricing: per-vehicle long-rental price -------------------------------------
-- Same function as before, with one change: the vehicle's base price is replaced
-- by its long-rental price when the rental is long enough (the global duration
-- discount is then not added on top).
create or replace function public.quote_reservation(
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
  v_base         numeric(10, 2);
  v_long         boolean := false;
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

  v_base := v.base_daily_rate_mad;
  if v.long_rental_min_days is not null and v_days >= v.long_rental_min_days then
    v_base := v.long_rental_daily_rate_mad;
    v_long := true;
  end if;

  v_local_start := (p_start_at at time zone s.timezone)::date;
  select sum(x.rate), max(x.min_days)
    into v_subtotal, v_min_days
  from (
    select
      case
        when vr.id is not null then
          coalesce(vr.daily_rate_mad, round(v_base * (1 + vr.adjustment_percent / 100), 2))
        when cr.id is not null then
          coalesce(cr.daily_rate_mad, round(v_base * (1 + cr.adjustment_percent / 100), 2))
        else v_base
      end as rate,
      coalesce(vr.min_days, cr.min_days, 1) as min_days
    from generate_series(0, v_days - 1) as g(i)
    left join public.seasonal_rates vr
      on vr.vehicle_id = v.id and vr.period @> (v_local_start + g.i)
    left join public.seasonal_rates cr
      on cr.category_id = v.category_id and cr.period @> (v_local_start + g.i)
  ) x;

  if v_days < v_min_days then perform private.fail('min_days_season', v_min_days::text); end if;

  if not v_long then
    select d.percent into v_pct
    from public.duration_discounts d
    where d.min_days <= v_days
    order by d.min_days desc
    limit 1;
  end if;
  v_discount := round(v_subtotal * coalesce(v_pct, 0) / 100, 2);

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
    'long_rental', v_long,
    'currency', 'MAD'
  );
end;
$$;
