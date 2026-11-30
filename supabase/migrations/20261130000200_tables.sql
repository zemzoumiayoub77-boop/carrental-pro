-- =============================================================================
-- CarRental Pro — 0002 Tables
-- Money: numeric(10,2) in MAD. Time: timestamptz (UTC), shown in Africa/Casablanca.
-- Translated text: jsonb {"fr","ar","en"} validated by private.is_i18n().
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Staff (linked 1:1 to auth.users)
-- -----------------------------------------------------------------------------
create table public.staff_profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null check (length(trim(full_name)) between 2 and 120),
  phone            text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  role             public.staff_role not null default 'agent',
  is_active        boolean not null default true,
  preferred_locale text not null default 'fr' check (preferred_locale in ('fr', 'ar', 'en')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Company settings (exactly one row)
-- -----------------------------------------------------------------------------
create table public.company_settings (
  id                  boolean primary key default true check (id),
  company_name        text not null,
  phone               text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_number     text not null check (whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  email               text not null,
  address             jsonb not null check (private.is_i18n(address)),
  city                text not null,
  social_links        jsonb not null default '{}'::jsonb check (jsonb_typeof(social_links) = 'object'),
  opening_hours       jsonb not null default '{}'::jsonb check (jsonb_typeof(opening_hours) = 'object'),
  currency            text not null default 'MAD' check (currency = 'MAD'),
  timezone            text not null default 'Africa/Casablanca',
  buffer_minutes      integer not null default 120 check (buffer_minutes between 0 and 1440),
  grace_minutes       integer not null default 59 check (grace_minutes between 0 and 240),
  min_rental_days     integer not null default 1 check (min_rental_days >= 1),
  max_rental_days     integer not null default 90 check (max_rental_days >= min_rental_days),
  min_notice_hours    integer not null default 3 check (min_notice_hours >= 0),
  max_pending_per_customer integer not null default 3 check (max_pending_per_customer >= 1),
  default_deposit_mad numeric(10, 2) not null default 5000 check (default_deposit_mad >= 0),
  updated_at          timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Catalogue
-- -----------------------------------------------------------------------------
create table public.vehicle_categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name       jsonb not null check (private.is_i18n(name)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.locations (
  id             uuid primary key default gen_random_uuid(),
  name           jsonb not null check (private.is_i18n(name)),
  type           public.location_type not null,
  address        jsonb check (address is null or private.is_i18n(address)),
  city           text not null,
  pickup_fee_mad numeric(10, 2) not null default 0 check (pickup_fee_mad >= 0),
  return_fee_mad numeric(10, 2) not null default 0 check (return_fee_mad >= 0),
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.vehicles (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id         uuid not null references public.vehicle_categories (id),
  brand               text not null check (length(trim(brand)) > 0),
  model               text not null check (length(trim(model)) > 0),
  year                integer not null check (year between 1990 and 2100),
  plate_number        text not null unique,
  vin                 text unique,
  color               text,
  transmission        public.transmission not null,
  fuel_type           public.fuel_type not null,
  seats               smallint not null check (seats between 1 and 20),
  doors               smallint not null check (doors between 2 and 6),
  luggage             smallint not null default 2 check (luggage between 0 and 15),
  has_ac              boolean not null default true,
  mileage_km          integer not null default 0 check (mileage_km >= 0),
  base_daily_rate_mad numeric(10, 2) not null check (base_daily_rate_mad > 0),
  deposit_mad         numeric(10, 2) not null default 5000 check (deposit_mad >= 0),
  min_driver_age      smallint not null default 21 check (min_driver_age between 18 and 99),
  min_license_years   smallint not null default 2 check (min_license_years between 0 and 50),
  description         jsonb not null default '{"fr": "-"}'::jsonb check (private.is_i18n(description)),
  features            text[] not null default '{}',
  status              public.vehicle_status not null default 'active',
  is_published        boolean not null default false,
  is_featured         boolean not null default false,
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);
create index vehicles_public_idx on public.vehicles (is_published, status) where deleted_at is null;
create index vehicles_category_idx on public.vehicles (category_id);

create table public.vehicle_images (
  id           uuid primary key default gen_random_uuid(),
  vehicle_id   uuid not null references public.vehicles (id) on delete cascade,
  storage_path text not null unique,
  alt          jsonb check (alt is null or private.is_i18n(alt)),
  sort_order   integer not null default 0,
  is_cover     boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index vehicle_images_one_cover on public.vehicle_images (vehicle_id) where is_cover;
create index vehicle_images_vehicle_idx on public.vehicle_images (vehicle_id, sort_order);

-- Seasonal prices apply to one vehicle OR one whole category; never overlapping.
-- Either a fixed daily price, or a percentage on top of each car's base price
-- (e.g. "Summer: +25% on all SUVs").
create table public.seasonal_rates (
  id                 uuid primary key default gen_random_uuid(),
  vehicle_id         uuid references public.vehicles (id) on delete cascade,
  category_id        uuid references public.vehicle_categories (id) on delete cascade,
  name               text not null,
  period             daterange not null check (not isempty(period) and lower_inc(period)),
  daily_rate_mad     numeric(10, 2) check (daily_rate_mad > 0),
  adjustment_percent numeric(6, 2) check (adjustment_percent between -90 and 300 and adjustment_percent <> 0),
  min_days           integer not null default 1 check (min_days >= 1),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint seasonal_rates_one_target check (num_nonnulls(vehicle_id, category_id) = 1),
  constraint seasonal_rates_one_price check (num_nonnulls(daily_rate_mad, adjustment_percent) = 1),
  constraint seasonal_rates_no_overlap_vehicle
    exclude using gist (vehicle_id with =, period with &&) where (vehicle_id is not null),
  constraint seasonal_rates_no_overlap_category
    exclude using gist (category_id with =, period with &&) where (category_id is not null)
);

create table public.duration_discounts (
  id         uuid primary key default gen_random_uuid(),
  min_days   integer not null unique check (min_days >= 2),
  percent    numeric(5, 2) not null check (percent > 0 and percent < 100),
  created_at timestamptz not null default now()
);

create table public.extras (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^[a-z0-9_]+$'),
  name         jsonb not null check (private.is_i18n(name)),
  description  jsonb check (description is null or private.is_i18n(description)),
  price_mad    numeric(10, 2) not null check (price_mad >= 0),
  pricing      public.extra_pricing not null,
  max_quantity smallint not null default 1 check (max_quantity between 1 and 10),
  is_active    boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Customers
-- -----------------------------------------------------------------------------
create table public.customers (
  id                    uuid primary key default gen_random_uuid(),
  full_name             text not null check (length(trim(full_name)) between 2 and 120),
  phone                 text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email                 text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp              text check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  date_of_birth         date,
  nationality           text,
  id_document_type      public.document_type,
  id_document_number    text,
  driver_license_number text,
  license_issued_on     date,
  address               text,
  city                  text,
  preferred_locale      text not null default 'fr' check (preferred_locale in ('fr', 'ar', 'en')),
  is_blacklisted        boolean not null default false,
  blacklist_reason      text,
  notes                 text,
  consent_at            timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index customers_name_idx on public.customers (lower(full_name));

create table public.customer_documents (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid not null references public.customers (id) on delete cascade,
  type         public.document_type not null,
  storage_path text not null unique,
  uploaded_by  uuid references public.staff_profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Reservations
-- -----------------------------------------------------------------------------
create table public.reservations (
  id                 uuid primary key default gen_random_uuid(),
  reference          text not null unique default private.generate_reference(),
  customer_id        uuid not null references public.customers (id),
  vehicle_id         uuid not null references public.vehicles (id),
  pickup_location_id uuid not null references public.locations (id),
  return_location_id uuid not null references public.locations (id),
  start_at           timestamptz not null,
  end_at             timestamptz not null,
  status             public.reservation_status not null default 'pending',
  source             public.reservation_source not null default 'website',
  -- Price snapshot (never recomputed after creation)
  rental_days        integer not null check (rental_days >= 1),
  daily_rate_mad     numeric(10, 2) not null check (daily_rate_mad >= 0),
  subtotal_mad       numeric(10, 2) not null check (subtotal_mad >= 0),
  extras_total_mad   numeric(10, 2) not null default 0 check (extras_total_mad >= 0),
  fees_mad           numeric(10, 2) not null default 0 check (fees_mad >= 0),
  discount_mad       numeric(10, 2) not null default 0 check (discount_mad >= 0),
  total_mad          numeric(10, 2) not null check (total_mad >= 0),
  deposit_mad        numeric(10, 2) not null default 0 check (deposit_mad >= 0),
  customer_message   text check (length(customer_message) <= 2000),
  flight_number      text check (length(flight_number) <= 20),
  internal_notes     text,
  locale             text not null default 'fr' check (locale in ('fr', 'ar', 'en')),
  rejection_reason   text,
  decided_by         uuid references public.staff_profiles (id) on delete set null,
  decided_at         timestamptz,
  picked_up_at       timestamptz,
  returned_at        timestamptz,
  created_by         uuid references public.staff_profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint reservations_valid_period check (end_at > start_at)
);
create index reservations_status_start_idx on public.reservations (status, start_at);
create index reservations_vehicle_start_idx on public.reservations (vehicle_id, start_at);
create index reservations_customer_idx on public.reservations (customer_id);

create table public.reservation_extras (
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  extra_id       uuid not null references public.extras (id),
  quantity       smallint not null check (quantity between 1 and 10),
  unit_price_mad numeric(10, 2) not null check (unit_price_mad >= 0),
  total_mad      numeric(10, 2) not null check (total_mad >= 0),
  primary key (reservation_id, extra_id)
);

create table public.reservation_status_history (
  id             bigint generated always as identity primary key,
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  from_status    public.reservation_status,
  to_status      public.reservation_status not null,
  changed_by     uuid references public.staff_profiles (id) on delete set null,
  note           text,
  created_at     timestamptz not null default now()
);
create index reservation_status_history_res_idx on public.reservation_status_history (reservation_id, created_at);

-- -----------------------------------------------------------------------------
-- Availability: the single source of truth for "this car is occupied".
-- Confirmed/active reservations AND maintenance live here. The exclusion
-- constraint makes overlapping occupancy for the same vehicle impossible,
-- even under concurrent transactions.
-- period = [start, end + cleaning buffer)
-- -----------------------------------------------------------------------------
create table public.availability_blocks (
  id             uuid primary key default gen_random_uuid(),
  vehicle_id     uuid not null references public.vehicles (id) on delete cascade,
  period         tstzrange not null,
  kind           public.block_kind not null,
  reservation_id uuid unique references public.reservations (id) on delete cascade,
  note           text,
  created_by     uuid references public.staff_profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint availability_blocks_valid_period
    check (not isempty(period) and lower_inc(period) and not upper_inc(period)
           and not lower_inf(period) and not upper_inf(period)),
  constraint availability_blocks_reservation_kind
    check ((kind = 'reservation') = (reservation_id is not null)),
  constraint availability_blocks_no_overlap
    exclude using gist (vehicle_id with =, period with &&)
);

-- -----------------------------------------------------------------------------
-- Payments ledger (manual for v1, ready for online payments later)
-- -----------------------------------------------------------------------------
create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete restrict,
  kind           public.payment_kind not null,
  method         public.payment_method not null,
  amount_mad     numeric(10, 2) not null check (amount_mad > 0),
  received_at    timestamptz not null default now(),
  recorded_by    uuid references public.staff_profiles (id) on delete set null,
  note           text,
  created_at     timestamptz not null default now()
);
create index payments_reservation_idx on public.payments (reservation_id);

-- -----------------------------------------------------------------------------
-- Platform
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  entity     text not null,
  entity_id  text,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id, created_at desc);
create index audit_log_created_idx on public.audit_log (created_at desc);

create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'staff_profiles', 'company_settings', 'vehicle_categories', 'locations', 'vehicles',
    'seasonal_rates', 'extras', 'customers', 'reservations', 'availability_blocks'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;
