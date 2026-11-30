-- =============================================================================
-- CarRental Pro — 0005 Audit trail and file storage
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Audit trail: who changed what, written by triggers (cannot be skipped by
-- the app). audit_log has no insert/update/delete grants → append-only.
-- -----------------------------------------------------------------------------
create function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  -- Ignore no-op updates (only updated_at changed)
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then
    return new;
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    (select auth.uid()),
    tg_op,
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id'),
    v_old,
    v_new
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'staff_profiles', 'company_settings', 'vehicle_categories', 'locations', 'vehicles',
    'vehicle_images', 'seasonal_rates', 'duration_discounts', 'extras', 'customers',
    'customer_documents', 'reservations', 'availability_blocks', 'payments'
  ] loop
    execute format(
      'create trigger audit_row_change after insert or update or delete on public.%I
         for each row execute function private.audit_row_change()', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Storage buckets
--   vehicle-images      public read (marketing photos), managers write
--   customer-documents  PRIVATE (ID cards, passports, licences) — staff only,
--                       served exclusively through short-lived signed URLs
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('vehicle-images', 'vehicle-images', true, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('customer-documents', 'customer-documents', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "managers upload vehicle images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'vehicle-images' and (select private.is_manager()));
create policy "managers update vehicle images" on storage.objects
  for update to authenticated
  using (bucket_id = 'vehicle-images' and (select private.is_manager()))
  with check (bucket_id = 'vehicle-images' and (select private.is_manager()));
create policy "managers delete vehicle images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'vehicle-images' and (select private.is_manager()));

create policy "staff read customer documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'customer-documents' and (select private.is_staff()));
create policy "staff upload customer documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'customer-documents' and (select private.is_staff()));
create policy "managers delete customer documents" on storage.objects
  for delete to authenticated
  using (bucket_id = 'customer-documents' and (select private.is_manager()));
