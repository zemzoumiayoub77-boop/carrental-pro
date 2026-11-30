-- =============================================================================
-- CarRental Pro — 0001 Foundation: extensions, schemas, enums, utilities
-- =============================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Helper functions live in a schema that the Data API (PostgREST) does NOT
-- expose, so they can only be used from SQL (RLS policies, other functions).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- New functions must never be executable by everyone by default.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.staff_role as enum ('owner', 'manager', 'agent');
create type public.vehicle_status as enum ('active', 'maintenance', 'retired');
create type public.transmission as enum ('manual', 'automatic');
create type public.fuel_type as enum ('petrol', 'diesel', 'hybrid', 'electric');
create type public.reservation_status as enum (
  'pending', 'confirmed', 'rejected', 'cancelled', 'active', 'completed', 'no_show'
);
create type public.reservation_source as enum ('website', 'whatsapp', 'phone', 'walk_in', 'admin');
create type public.block_kind as enum ('reservation', 'maintenance', 'other');
create type public.location_type as enum ('agency', 'airport', 'train_station', 'hotel_delivery', 'city');
create type public.extra_pricing as enum ('per_day', 'per_rental');
create type public.document_type as enum ('driver_license', 'national_id', 'passport', 'other');
create type public.payment_method as enum ('cash', 'card', 'transfer');
create type public.payment_kind as enum ('rental', 'deposit', 'deposit_refund', 'fee');

-- -----------------------------------------------------------------------------
-- Utilities
-- -----------------------------------------------------------------------------

-- A translated text value: {"fr": "...", "ar": "...", "en": "..."}; French is mandatory.
create function private.is_i18n(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null
     and jsonb_typeof(value) = 'object'
     and coalesce(length(trim(value ->> 'fr')), 0) > 0
     and not exists (
       select 1 from jsonb_each(value) e
       where e.key not in ('fr', 'ar', 'en') or jsonb_typeof(e.value) <> 'string'
     );
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Human-friendly, non-sequential reservation reference, e.g. CRP-7K3QX9.
-- Uses gen_random_uuid() (cryptographically strong) as the entropy source and
-- an alphabet without ambiguous characters (0/O, 1/I/L).
create function private.generate_reference()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  raw bytea := uuid_send(gen_random_uuid());
  result text := 'CRP-';
begin
  for i in 0..5 loop
    result := result || substr(alphabet, (get_byte(raw, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;
