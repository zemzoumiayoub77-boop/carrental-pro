-- =============================================================================
-- Web Push notifications for staff (new booking requests, morning alerts).
--
--   push_subscriptions  one row per device a staff member enabled; each member
--                       sees / adds / removes only their own devices.
--   push_config         VAPID key pair. No grants to anon / authenticated:
--                       only the server (service role) reads it. The private
--                       key is inserted by script, never committed.
-- =============================================================================

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null default auth.uid() references public.staff_profiles (id) on delete cascade,
  endpoint    text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh      text not null check (length(p256dh) between 40 and 200),
  auth        text not null check (length(auth) between 10 and 100),
  user_agent  text check (length(user_agent) <= 300),
  created_at  timestamptz not null default now()
);
create index push_subscriptions_staff_idx on public.push_subscriptions (staff_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

create policy "staff read own push devices" on public.push_subscriptions
  for select to authenticated using (staff_id = (select auth.uid()) and (select private.is_staff()));
create policy "staff add own push devices" on public.push_subscriptions
  for insert to authenticated with check (staff_id = (select auth.uid()) and (select private.is_staff()));
create policy "staff remove own push devices" on public.push_subscriptions
  for delete to authenticated using (staff_id = (select auth.uid()));

create table public.push_config (
  id           boolean primary key default true check (id),
  public_key   text not null,
  private_key  text not null,
  subject      text not null default 'mailto:contact@example.com',
  created_at   timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
