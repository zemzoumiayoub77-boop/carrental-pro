-- =============================================================================
-- CarRental Pro — 0011 Notifications and legal versions (Phase 7)
--   - notification_log: every transactional e-mail attempt (sent / failed /
--     skipped), written by the server only. A failed e-mail never blocks or
--     loses a booking; it is recorded here so staff can follow up.
--   - reservations remember which version of the rental terms and privacy
--     policy the customer accepted on the website.
-- Additive only.
-- =============================================================================

create table public.notification_log (
  id             bigint generated always as identity primary key,
  kind           text not null check (kind in (
                   'request_customer', 'request_staff', 'confirmed', 'rejected', 'cancelled', 'invitation')),
  reservation_id uuid references public.reservations (id) on delete set null,
  staff_id       uuid references public.staff_profiles (id) on delete set null,
  recipient      text not null check (length(recipient) between 3 and 254),
  subject        text not null check (length(subject) <= 300),
  locale         text not null default 'fr' check (locale in ('fr', 'ar', 'en')),
  status         text not null check (status in ('sent', 'failed', 'skipped')),
  provider_id    text check (length(provider_id) <= 100),
  error          text check (length(error) <= 300),
  created_at     timestamptz not null default now()
);
create index notification_log_reservation_idx on public.notification_log (reservation_id, created_at desc);
create index notification_log_created_idx on public.notification_log (created_at desc);

alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;
grant select on public.notification_log to authenticated;
grant all on public.notification_log to service_role;

-- Staff see e-mails about bookings; managers see everything (incl. invitations).
create policy "staff read booking notifications" on public.notification_log
  for select to authenticated
  using (
    (select private.is_manager())
    or (reservation_id is not null and (select private.is_staff()))
  );

alter table public.reservations
  add column if not exists terms_version   text check (terms_version is null or length(terms_version) <= 40),
  add column if not exists privacy_version text check (privacy_version is null or length(privacy_version) <= 40);
