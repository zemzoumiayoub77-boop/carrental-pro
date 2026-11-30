-- =============================================================================
-- CarRental Pro — 0003 Security: role helpers, staff provisioning, grants, RLS
--
-- Model: default deny. Every table has RLS enabled. Table/column GRANTs decide
-- WHAT an API role may touch; RLS policies decide WHICH ROWS. Anything that
-- changes bookings goes through SECURITY DEFINER functions (0004) that check
-- roles themselves.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Role helpers (private schema: not callable through the Data API)
-- -----------------------------------------------------------------------------

-- Role of the calling user, or NULL if not an active staff member.
create function private.current_staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = ''
as $$
  select sp.role
  from public.staff_profiles sp
  where sp.id = (select auth.uid()) and sp.is_active;
$$;

-- A user who has enrolled an authenticator app must have completed the second
-- factor (aal2) in this session. Users without a verified factor pass; the app
-- forces owners to enrol before they can use the dashboard.
create function private.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.status = 'verified'
      );
$$;

create function private.has_role(roles public.staff_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_staff_role() = any (roles), false)
     and private.mfa_satisfied();
$$;

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['owner', 'manager', 'agent']::public.staff_role[]);
$$;

create function private.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['owner', 'manager']::public.staff_role[]);
$$;

create function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['owner']::public.staff_role[]);
$$;

grant execute on function
  private.current_staff_role(), private.mfa_satisfied(), private.has_role(public.staff_role[]),
  private.is_staff(), private.is_manager(), private.is_owner(), private.is_i18n(jsonb)
to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Staff provisioning
-- Staff are created only by the server (service role) through invitations,
-- with the role stored in app_metadata — which end users cannot modify.
-- user_metadata is user-editable and is deliberately ignored.
-- -----------------------------------------------------------------------------
create function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_app_meta_data ? 'staff_role' then
    insert into public.staff_profiles (id, full_name, role)
    values (
      new.id,
      coalesce(nullif(trim(new.raw_app_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
      (new.raw_app_meta_data ->> 'staff_role')::public.staff_role
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- Grants: start from nothing, then open exactly what is needed.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Public (anon) read access — catalogue only. Note the column list on
-- vehicles: plate number, VIN and mileage are never readable publicly.
grant select on public.vehicle_categories, public.locations, public.extras,
  public.duration_discounts, public.company_settings, public.vehicle_images
to anon;
grant select (
  id, slug, category_id, brand, model, year, color, transmission, fuel_type, seats, doors,
  luggage, has_ac, base_daily_rate_mad, deposit_mad, min_driver_age, min_license_years,
  description, features, status, is_published, is_featured, sort_order, deleted_at
) on public.vehicles to anon;

-- Authenticated (staff) — RLS narrows rows and roles.
grant select on
  public.staff_profiles, public.company_settings, public.vehicle_categories, public.locations,
  public.vehicles, public.vehicle_images, public.seasonal_rates, public.duration_discounts,
  public.extras, public.customers, public.customer_documents, public.reservations,
  public.reservation_extras, public.reservation_status_history, public.availability_blocks,
  public.payments, public.audit_log
to authenticated;

grant insert, update, delete on
  public.vehicle_categories, public.locations, public.vehicles, public.vehicle_images,
  public.seasonal_rates, public.duration_discounts, public.extras, public.customers,
  public.availability_blocks
to authenticated;

grant insert, delete on public.customer_documents to authenticated;
grant insert on public.payments to authenticated;
grant update on public.company_settings to authenticated;
-- Staff may edit only their own non-privileged profile fields.
grant update (full_name, phone, preferred_locale) on public.staff_profiles to authenticated;
-- Reservation status, dates and prices change only through functions.
grant update (internal_notes, flight_number) on public.reservations to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.staff_profiles            enable row level security;
alter table public.company_settings          enable row level security;
alter table public.vehicle_categories        enable row level security;
alter table public.locations                 enable row level security;
alter table public.vehicles                  enable row level security;
alter table public.vehicle_images            enable row level security;
alter table public.seasonal_rates            enable row level security;
alter table public.duration_discounts        enable row level security;
alter table public.extras                    enable row level security;
alter table public.customers                 enable row level security;
alter table public.customer_documents        enable row level security;
alter table public.reservations              enable row level security;
alter table public.reservation_extras        enable row level security;
alter table public.reservation_status_history enable row level security;
alter table public.availability_blocks       enable row level security;
alter table public.payments                  enable row level security;
alter table public.audit_log                 enable row level security;
alter table public.rate_limits               enable row level security;

-- staff_profiles
create policy "staff read team" on public.staff_profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy "staff update own profile" on public.staff_profiles
  for update to authenticated
  using (id = (select auth.uid()) and is_active)
  with check (id = (select auth.uid()));

-- company_settings
create policy "anyone reads company settings" on public.company_settings
  for select to anon, authenticated using (true);
create policy "owner updates company settings" on public.company_settings
  for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- catalogue: categories, locations, extras, discounts
create policy "anyone reads categories" on public.vehicle_categories
  for select to anon, authenticated using (true);
create policy "managers write categories" on public.vehicle_categories
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

create policy "public reads active locations" on public.locations
  for select to anon, authenticated using (is_active or (select private.is_staff()));
create policy "managers write locations" on public.locations
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

create policy "public reads active extras" on public.extras
  for select to anon, authenticated using (is_active or (select private.is_staff()));
create policy "managers write extras" on public.extras
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

create policy "anyone reads duration discounts" on public.duration_discounts
  for select to anon, authenticated using (true);
create policy "managers write duration discounts" on public.duration_discounts
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

create policy "staff read seasonal rates" on public.seasonal_rates
  for select to authenticated using ((select private.is_staff()));
create policy "managers write seasonal rates" on public.seasonal_rates
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

-- vehicles
create policy "public reads published vehicles" on public.vehicles
  for select to anon, authenticated
  using ((is_published and deleted_at is null and status <> 'retired') or (select private.is_staff()));
create policy "managers insert vehicles" on public.vehicles
  for insert to authenticated with check ((select private.is_manager()));
create policy "managers update vehicles" on public.vehicles
  for update to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));
create policy "owner deletes vehicles" on public.vehicles
  for delete to authenticated using ((select private.is_owner()));

create policy "public reads images of visible vehicles" on public.vehicle_images
  for select to anon, authenticated
  using (exists (select 1 from public.vehicles v where v.id = vehicle_id));
create policy "managers write vehicle images" on public.vehicle_images
  for all to authenticated
  using ((select private.is_manager())) with check ((select private.is_manager()));

-- customers & documents
create policy "staff read customers" on public.customers
  for select to authenticated using ((select private.is_staff()));
create policy "staff insert customers" on public.customers
  for insert to authenticated with check ((select private.is_staff()));
create policy "staff update customers" on public.customers
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "owner deletes customers" on public.customers
  for delete to authenticated using ((select private.is_owner()));

create policy "staff read customer documents" on public.customer_documents
  for select to authenticated using ((select private.is_staff()));
create policy "staff add customer documents" on public.customer_documents
  for insert to authenticated
  with check ((select private.is_staff()) and uploaded_by = (select auth.uid()));
create policy "managers delete customer documents" on public.customer_documents
  for delete to authenticated using ((select private.is_manager()));

-- reservations (writes go through functions; staff may edit notes)
create policy "staff read reservations" on public.reservations
  for select to authenticated using ((select private.is_staff()));
create policy "staff edit reservation notes" on public.reservations
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy "staff read reservation extras" on public.reservation_extras
  for select to authenticated using ((select private.is_staff()));
create policy "staff read reservation history" on public.reservation_status_history
  for select to authenticated using ((select private.is_staff()));

-- availability blocks: reservation blocks are managed only by functions
create policy "staff read availability blocks" on public.availability_blocks
  for select to authenticated using ((select private.is_staff()));
create policy "managers insert manual blocks" on public.availability_blocks
  for insert to authenticated
  with check ((select private.is_manager()) and kind <> 'reservation' and reservation_id is null);
create policy "managers update manual blocks" on public.availability_blocks
  for update to authenticated
  using ((select private.is_manager()) and kind <> 'reservation')
  with check ((select private.is_manager()) and kind <> 'reservation' and reservation_id is null);
create policy "managers delete manual blocks" on public.availability_blocks
  for delete to authenticated
  using ((select private.is_manager()) and kind <> 'reservation');

-- payments
create policy "staff read payments" on public.payments
  for select to authenticated using ((select private.is_staff()));
create policy "staff record payments" on public.payments
  for insert to authenticated
  with check ((select private.is_staff()) and recorded_by = (select auth.uid()));

-- audit log: read-only for managers; written only by triggers
create policy "managers read audit log" on public.audit_log
  for select to authenticated using ((select private.is_manager()));

-- rate_limits: no policies → no API access at all (service role functions only)
