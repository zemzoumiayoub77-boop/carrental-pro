-- =============================================================================
-- CarRental Pro — 0013 One administration space, customer reviews
--
-- 1. The "agent" role is retired. Only the owner and managers administer the
--    agency. Nothing is deleted:
--    - existing agent accounts are deactivated (is_active = false), their
--      sign-in is blocked and their open sessions revoked;
--    - their profile rows stay, so history (who confirmed a booking, who
--      recorded a payment, audit log) keeps its author;
--    - the enum value stays (removing it would rewrite every dependent table
--      for no gain); a constraint forbids any ACTIVE agent from now on;
--    - private.is_staff() now means owner or manager: every RLS policy that
--      used it (payments, customers, reservations…) follows automatically.
--
-- 2. Customer reviews, verified: a review can only be written through a
--    unique, expiring, single-use link tied to a COMPLETED reservation.
--    - review_invitations stores the SHA-256 of the token, never the token;
--    - reviews are "pending" until a manager approves them;
--    - the public sees approved reviews only, through published_reviews(),
--      which returns no personal data beyond the name the customer chose.
-- Additive for data: no business row is deleted.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Retire the agent role
-- -----------------------------------------------------------------------------

update public.staff_profiles set is_active = false where role = 'agent' and is_active;

-- Block sign-in and revoke sessions of retired agents (hosted Supabase Auth).
-- Guarded: the local verification stub has no such columns/tables.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'users' and column_name = 'banned_until') then
    -- Same as the app's ban (876000h ≈ 100 years); 'infinity' cannot be read by Supabase Auth.
    update auth.users u set banned_until = now() + interval '876000 hours'
     where exists (select 1 from public.staff_profiles sp where sp.id = u.id and sp.role = 'agent');
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'auth' and table_name = 'sessions') then
    delete from auth.sessions s
     where exists (select 1 from public.staff_profiles sp where sp.id = s.user_id and sp.role = 'agent');
  end if;
end $$;

alter table public.staff_profiles alter column role set default 'manager';
alter table public.staff_profiles
  add constraint staff_profiles_no_active_agent check (role <> 'agent' or not is_active);

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['owner', 'manager']::public.staff_role[]);
$$;

-- An "agent" role in app_metadata (old invitation, manual mistake) never
-- yields an active account.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.staff_role;
begin
  if new.raw_app_meta_data ? 'staff_role' then
    v_role := (new.raw_app_meta_data ->> 'staff_role')::public.staff_role;
    insert into public.staff_profiles (id, full_name, role, is_active)
    values (
      new.id,
      coalesce(nullif(trim(new.raw_app_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
      v_role,
      v_role <> 'agent'
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.admin_update_staff(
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

  -- The agent role is retired: it can be kept on an inactive (historical)
  -- profile, never given or reactivated.
  if p_role = 'agent' and (p_is_active or sp.role <> 'agent') then
    perform private.fail('role_retired');
  end if;

  if sp.role = 'owner' and sp.is_active and (p_role <> 'owner' or not p_is_active)
     and (select count(*) from public.staff_profiles where role = 'owner' and is_active) <= 1 then
    perform private.fail('last_owner');
  end if;

  if p_staff_id = (select auth.uid()) and (p_role <> sp.role or p_is_active <> sp.is_active) then
    perform private.fail('cannot_change_self');
  end if;

  update public.staff_profiles
    set role = p_role, is_active = p_is_active
    where id = p_staff_id
    returning * into sp;
  return sp;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Customer reviews
-- -----------------------------------------------------------------------------

create type public.review_status as enum ('pending', 'approved', 'rejected');

create table public.review_invitations (
  id             uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references public.reservations (id) on delete cascade,
  token_hash     bytea not null unique,
  created_by     uuid references public.staff_profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  used_at        timestamptz
);

create table public.reviews (
  id               uuid primary key default gen_random_uuid(),
  reservation_id   uuid not null unique references public.reservations (id) on delete cascade,
  -- Shown publicly only if the customer ticked it
  vehicle_id       uuid references public.vehicles (id) on delete set null,
  display_name     text not null check (length(trim(display_name)) between 2 and 60),
  city             text check (city is null or length(trim(city)) between 2 and 60),
  rating           smallint not null check (rating between 1 and 5),
  comment          text not null check (length(trim(comment)) between 10 and 1000),
  locale           text not null default 'fr' check (locale in ('fr', 'ar', 'en')),
  status           public.review_status not null default 'pending',
  submitted_at     timestamptz not null default now(),
  moderated_at     timestamptz,
  moderated_by     uuid references public.staff_profiles (id) on delete set null,
  published_at     timestamptz,
  rejection_reason text check (rejection_reason is null or length(trim(rejection_reason)) between 3 and 300),
  -- No links (spam) and no card numbers in public text
  constraint reviews_no_links check (
    (comment || ' ' || display_name || ' ' || coalesce(city, '')) !~* '(https?://|www\.|\.(com|net|org|ma|fr|ru|io|xyz)(/|\s|$))'
  ),
  constraint reviews_no_card_data check (not private.contains_card_number(comment)),
  constraint reviews_published_consistent check ((status = 'approved') = (published_at is not null))
);

create index reviews_status_idx on public.reviews (status, submitted_at desc);
create index reviews_published_idx on public.reviews (published_at desc) where status = 'approved';

alter table public.review_invitations enable row level security;
alter table public.reviews enable row level security;

-- Staff (owner, managers) read; nobody writes directly — functions only.
-- The public has NO table access: it reads through published_reviews().
revoke all on public.review_invitations, public.reviews from anon, authenticated;
grant select on public.reviews, public.review_invitations to authenticated;
grant all on public.reviews, public.review_invitations to service_role;
create policy "staff read reviews" on public.reviews
  for select to authenticated using ((select private.is_staff()));
create policy "staff read review invitations" on public.review_invitations
  for select to authenticated using ((select private.is_staff()));

create trigger audit_row_change after insert or update or delete on public.reviews
  for each row execute function private.audit_row_change();

create function private.review_token_hash(p_token text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(convert_to(coalesce(p_token, ''), 'UTF8'), 'sha256');
$$;

-- -----------------------------------------------------------------------------
-- create_review_invitation(reservation): returns the plain token ONCE.
-- A new call replaces the previous link (the old one stops working).
-- -----------------------------------------------------------------------------
create function public.create_review_invitation(p_reservation_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r       public.reservations;
  v_token text;
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.reservations where id = p_reservation_id;
  if not found then perform private.fail('reservation_not_found'); end if;
  if r.status <> 'completed' then perform private.fail('reservation_not_completed'); end if;
  if exists (select 1 from public.reviews where reservation_id = r.id)
     or exists (select 1 from public.review_invitations where reservation_id = r.id and used_at is not null) then
    perform private.fail('review_already_submitted');
  end if;

  -- 32 random bytes, URL-safe, no padding
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');

  insert into public.review_invitations (reservation_id, token_hash, created_by, expires_at)
  values (r.id, private.review_token_hash(v_token), (select auth.uid()), now() + interval '30 days')
  on conflict (reservation_id) do update
    set token_hash = excluded.token_hash, created_by = excluded.created_by,
        created_at = now(), expires_at = excluded.expires_at;
  return v_token;
end;
$$;

-- -----------------------------------------------------------------------------
-- review_invitation_info(token): what the public review form needs, nothing
-- more (first name and car — no phone, e-mail, price or reference).
-- -----------------------------------------------------------------------------
create function public.review_invitation_info(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  i public.review_invitations;
begin
  if p_token is null or length(p_token) not between 20 and 100 then
    return jsonb_build_object('state', 'invalid');
  end if;
  select * into i from public.review_invitations where token_hash = private.review_token_hash(p_token);
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  if i.used_at is not null then return jsonb_build_object('state', 'used'); end if;
  if i.expires_at < now() then return jsonb_build_object('state', 'expired'); end if;

  return (
    select jsonb_build_object(
      'state', 'valid',
      'first_name', split_part(trim(c.full_name), ' ', 1),
      'suggested_name', trim(split_part(trim(c.full_name), ' ', 1) || ' ' ||
                             coalesce(left(nullif(split_part(trim(c.full_name), ' ', 2), ''), 1) || '.', '')),
      'city', c.city,
      'vehicle', v.brand || ' ' || v.model
    )
    from public.reservations r
    join public.customers c on c.id = r.customer_id
    join public.vehicles v on v.id = r.vehicle_id
    where r.id = i.reservation_id
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- submit_review(token, p): one review per invitation, stored as pending.
-- -----------------------------------------------------------------------------
create function public.submit_review(p_token text, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  i      public.review_invitations;
  r      public.reservations;
  v_city text := nullif(trim(p ->> 'city'), '');
begin
  if p_token is null or length(p_token) not between 20 and 100 then
    perform private.fail('review_invite_invalid');
  end if;
  select * into i from public.review_invitations
   where token_hash = private.review_token_hash(p_token)
   for update;
  if not found then perform private.fail('review_invite_invalid'); end if;
  if i.used_at is not null then perform private.fail('review_already_submitted'); end if;
  if i.expires_at < now() then perform private.fail('review_invite_expired'); end if;

  select * into r from public.reservations where id = i.reservation_id;
  if r.status <> 'completed' then perform private.fail('reservation_not_completed'); end if;

  insert into public.reviews (reservation_id, vehicle_id, display_name, city, rating, comment, locale)
  values (
    r.id,
    case when coalesce((p ->> 'show_vehicle')::boolean, false) then r.vehicle_id end,
    trim(p ->> 'display_name'),
    v_city,
    (p ->> 'rating')::smallint,
    trim(p ->> 'comment'),
    coalesce(nullif(p ->> 'locale', ''), 'fr')
  );
  update public.review_invitations set used_at = now() where id = i.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Moderation (owner, managers)
-- -----------------------------------------------------------------------------
create function public.moderate_review(p_review_id uuid, p_status public.review_status, p_reason text default null)
returns public.reviews
language plpgsql
security definer
set search_path = ''
as $$
declare
  rv public.reviews;
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status = 'pending' then perform private.fail('invalid_transition'); end if;
  select * into rv from public.reviews where id = p_review_id for update;
  if not found then perform private.fail('review_not_found'); end if;

  update public.reviews
     set status = p_status,
         moderated_at = now(),
         moderated_by = (select auth.uid()),
         published_at = case when p_status = 'approved' then coalesce(rv.published_at, now()) end,
         rejection_reason = case when p_status = 'rejected' then nullif(trim(p_reason), '') end
   where id = p_review_id
  returning * into rv;
  return rv;
end;
$$;

-- Hard delete (spam, request of the customer). Recorded in the audit log.
create function public.delete_review(p_review_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.reviews where id = p_review_id;
  if not found then perform private.fail('review_not_found'); end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- published_reviews(limit): public, approved reviews only, real figures.
-- -----------------------------------------------------------------------------
create function public.published_reviews(p_limit integer default 9)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'count', (select count(*) from public.reviews where status = 'approved'),
    'average', (select round(avg(rating)::numeric, 1) from public.reviews where status = 'approved'),
    'items', coalesce((
      select jsonb_agg(x order by x.published_at desc)
      from (
        select rv.id, rv.display_name, rv.city, rv.rating, rv.comment, rv.published_at,
               case when v.id is not null then v.brand || ' ' || v.model end as vehicle
        from public.reviews rv
        left join public.vehicles v on v.id = rv.vehicle_id
        where rv.status = 'approved'
        order by rv.published_at desc
        limit least(greatest(coalesce(p_limit, 9), 1), 24)
      ) x
    ), '[]'::jsonb)
  );
$$;

revoke execute on function
  private.review_token_hash(text),
  public.create_review_invitation(uuid), public.review_invitation_info(text), public.submit_review(text, jsonb),
  public.moderate_review(uuid, public.review_status, text), public.delete_review(uuid), public.published_reviews(integer)
from public, anon, authenticated;

grant execute on function private.review_token_hash(text) to service_role;
grant execute on function
  public.create_review_invitation(uuid), public.moderate_review(uuid, public.review_status, text), public.delete_review(uuid)
to authenticated, service_role;
grant execute on function
  public.review_invitation_info(text), public.submit_review(text, jsonb), public.published_reviews(integer)
to anon, authenticated, service_role;
