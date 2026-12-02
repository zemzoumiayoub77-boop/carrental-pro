# CarRental Pro — Architecture & Delivery Plan

> Status: **Approved 2026-11-30** · Phases 0–1 implemented · see §10 for decisions taken during implementation
> Scope: public multilingual website + fleet/reservation management for a Moroccan rental company (20–40 vehicles).

---

## 1. Requirements analysis

### 1.1 Actors
| Actor | Auth | Needs |
|---|---|---|
| **Visitor / customer** | None (guest) | Browse fleet, check availability, get a price, send a reservation request, contact via WhatsApp |
| ~~Agent~~ (retired 2026-12-02) | — | Role removed: one administration space for owner + managers (old agent profiles kept inactive for history) |
| **Manager** | Email + password (+MFA recommended) | Bookings, customers, calendar, payments, fleet, pricing, extras, locations, expenses, reports, reviews |
| **Owner** | Email + password + **MFA required** | Everything + team, company settings, audit log, deletions |

### 1.2 Functional requirements (explicit + derived)
| # | Requirement | Derived details |
|---|---|---|
| F1 | Multilingual site FR / AR / EN | FR default (Moroccan market); AR fully RTL; translated vehicle descriptions; locale-aware SEO (`hreflang`) |
| F2 | Fleet showcase | Categories, filters (category, gearbox, fuel, seats, price), photo gallery, specs, "from X MAD/day" |
| F3 | Reservation requests | Dates/times, pickup & return location, extras (child seat, GPS, extra driver), customer details, server-computed quote |
| F4 | Manual approval | State machine: `pending → confirmed / rejected`, then `active → completed`, plus `cancelled`, `no_show` |
| F5 | Real-time availability | Checked at search time, at submission time, and **enforced by the DB at confirmation time** |
| F6 | Secure admin dashboard | Invite-only staff, roles, MFA, audit log |
| F7 | Vehicle & customer management | CRUD, images, documents (license/CIN/passport scans), blacklist flag, history |
| F8 | Reservation calendar | Timeline: vehicles × days, reservations + maintenance blocks |
| F9 | WhatsApp | Floating click-to-chat, prefilled messages (with reservation reference), one-click "message customer" in admin |
| F10 | Social media | Links, Open Graph/Twitter cards per page & per vehicle, share buttons |

### 1.3 Moroccan business specifics I'm designing for
- **Currency MAD**, prices per 24h period, **security deposit (caution)**, minimum driver age & license seniority.
- **Airport pickups** (e.g. Mohammed V, Marrakech-Menara) with delivery fees; one-way returns.
- **Timezone `Africa/Casablanca`** — Morocco's offset changes (Ramadan switch, government decisions; the IANA database shipped with Node 24 / tzdata 2026c already shows UTC+0 for late 2026). All timestamps stored as `timestamptz` (UTC) and rendered with the IANA zone, in both Postgres and the app; never hand-rolled offsets.
- **Western digits (0-9) in the Arabic UI** (standard in Morocco) → `ar-MA` with `numberingSystem: 'latn'`.
- **Phone numbers in E.164** (`+2126…`), used for WhatsApp links and customer de-duplication.
- **Law 09-08 (CNDP)** on personal data: consent checkbox, privacy policy, retention policy, protection of ID scans. Note: hosting in the EU is a cross-border transfer that should be declared to the CNDP — a business/legal step, flagged here.
- **No online payment in v1** (manual approval + payment at pickup). Data model keeps a `payments` ledger so CMI online payment can be added later.

### 1.4 Non-functional
Responsive (mobile-first — most traffic will be mobile/WhatsApp), fast (LCP < 2.5s on 4G), accessible (WCAG 2.1 AA), SEO-friendly, simple admin for non-technical users, auditable, backed up.

---

## 2. Architecture

### 2.1 Overview

```
 Browser (public site / admin)
        │  HTTPS
        ▼
 ┌───────────────────────────── Next.js (Vercel) ─────────────────────────────┐
 │  Proxy/middleware: locale routing, Supabase session refresh, admin gate    │
 │                                                                             │
 │  Presentation   app/[locale]/(public)…  app/[locale]/admin/…               │
 │       │  (React Server Components by default, client components for forms) │
 │       ▼                                                                     │
 │  Application    features/*/actions.ts   (Server Actions: Zod + authz)      │
 │                 features/*/queries.ts   (server-only reads)                │
 │       │                                                                     │
 │  Infrastructure lib/supabase/{server,browser,admin}  lib/email  lib/turnstile│
 └───────┼─────────────────────────────────────────────────────────────────────┘
         ▼
 ┌──────────────────────────── Supabase (EU – Paris) ─────────────────────────┐
 │ Auth (staff only, invite-only, MFA)                                         │
 │ Postgres: tables + RLS + SQL functions (quote, availability, transitions)   │
 │           EXCLUDE constraint = double-booking impossible                    │
 │ Storage: vehicle-images (public read) · customer-documents (private)        │
 └─────────────────────────────────────────────────────────────────────────────┘
 External: Resend (email) · Cloudflare Turnstile (anti-spam) · WhatsApp (wa.me links)
```

### 2.2 Key decisions and why

| Decision | Choice | Reasoning |
|---|---|---|
| Repo shape | **Single Next.js app** + `supabase/` folder (not a monorepo) | One team, one deployable. A monorepo adds tooling cost with no benefit at this size. Separation of concerns is achieved by layers/folders, not packages. |
| Routing | **App Router**, Server Components by default | Data fetched on the server → no secrets or raw queries in the browser, better SEO, smaller JS bundles. |
| Backend | **Server Actions** for mutations, **Route Handlers** only for webhooks/cron/auth callback/ICS | Type-safe end-to-end, no separate API to maintain. Every action treated as a public endpoint: validate + authorize inside it. |
| Business rules | **Critical rules in Postgres** (pricing quote, availability, status transitions, conflict constraint) | Rules that protect money and bookings must hold no matter which client calls the DB. App code can't be bypassed around them. |
| Auth | **Supabase Auth via `@supabase/ssr`** (HTTP-only cookies), sign-ups **disabled**, staff **invited** | No customer accounts in v1: guests reserve with name/phone — lowest friction, matches WhatsApp-driven market. |
| Authorization | Role in `staff_profiles`, enforced in **RLS** *and* re-checked in Server Actions | Defence in depth: a bug in one layer doesn't leak data. |
| Public writes | **Anon role has no write access.** Public reservation goes through a Server Action → Zod → Turnstile → rate limit → SQL function executed with service role on the server | If anon could insert directly, the anon key (public by design) would allow bypassing captcha and validation. |
| Public reads | RLS lets anon read only **published** vehicles, images, categories, locations, extras; availability via a `SECURITY DEFINER` function that returns busy ranges only (no customer data) | Minimal exposure. |
| i18n | **Native Next.js i18n**: `/[locale]` root segment + `next/root-params` + typed JSON dictionaries (see §10), translated DB content in `jsonb` (`{fr, ar, en}`) | Zero dependency, built for Cache Components/static prerendering, compile-time-checked message keys. `jsonb` avoids a join-heavy translation table for ~3 languages. |
| RTL | `<html dir="rtl">` for `ar`, Tailwind **logical utilities** only (`ms-`, `pe-`, `start-`, `text-start`) | One codebase, mirrors automatically; lint rule bans `ml-/mr-/left-/right-`. |
| UI kit | **Tailwind CSS v4 + shadcn/ui (Radix primitives)** | Accessible primitives, code owned in-repo (customizable), RTL-aware. |
| Forms | **react-hook-form + Zod** (same schema client & server) | Instant feedback client-side; the server re-validates with the identical schema. |
| Dates | `date-fns` + `@date-fns/tz`, `react-day-picker` | Timezone-correct, locale packs for fr/ar/en, RTL support. |
| Calendar | **Custom timeline component** (vehicles × days grid) | 40 rows is small; FullCalendar's resource timeline needs a paid licence. Mobile gets an agenda list. |
| Email | **Resend** (React Email templates in 3 languages) | Simple API, good deliverability. |
| Anti-spam | **Cloudflare Turnstile** + honeypot + Postgres rate-limit table | Free, privacy-friendly, no extra infrastructure (no Redis needed). |
| Hosting | **Vercel** + **Supabase EU (Paris)** | Closest Supabase region to Morocco; zero-ops. Vercel Cron for reminders. |
| Testing | **Vitest** (units), **pgTAP** (RLS + constraints), **Playwright** (E2E incl. RTL) | The DB holds critical rules, so the DB gets its own tests. |

### 2.3 Double-booking protection (the most important design decision)

**Problem:** two staff confirm overlapping requests at the same moment; app-level "check then insert" has a race window.

**Solution:** a single `availability_blocks` table that holds *everything that occupies a vehicle* (confirmed/active reservations **and** maintenance). Postgres enforces non-overlap with an **exclusion constraint**, which is atomic and race-free:

```sql
create extension if not exists btree_gist;

create table availability_blocks (
  id              uuid primary key default gen_random_uuid(),
  vehicle_id      uuid not null references vehicles(id),
  period          tstzrange not null,          -- [start, end + cleaning buffer)
  kind            block_kind not null,          -- 'reservation' | 'maintenance' | 'other'
  reservation_id  uuid unique references reservations(id) on delete cascade,
  note            text,
  created_by      uuid references staff_profiles(id),
  created_at      timestamptz not null default now(),
  constraint period_valid check (not isempty(period)),
  constraint no_overlap exclude using gist (vehicle_id with =, period with &&)
);
```

- **Pending requests do not block** — several customers may request the same car; the owner picks. Admin sees overlapping pending requests flagged.
- `confirm_reservation(id)` (SQL function, one transaction): checks status = `pending`, re-computes nothing customer-facing, inserts the block, updates status, writes history. If another booking won, Postgres raises `23P01 exclusion_violation`, mapped to a friendly message: *"This car is already booked for these dates."*
- Reject / cancel / no-show → block deleted. Early return → block period shortened (frees the car).
- Cleaning buffer (e.g. 2h, from settings) is added to the block end so back-to-back rentals keep turnaround time.
- Public availability check uses the same overlap logic, so what the customer sees matches what the DB enforces.

### 2.4 Pricing (never trust the client)
`quote_reservation(vehicle_id, start_at, end_at, pickup_loc, return_loc, extras jsonb)` returns days, daily rate (seasonal rate if one applies, else base), long-rental discount, extras, delivery fees, total, deposit. The form shows it live; on submit the server recomputes it and **stores a snapshot** on the reservation, so later price changes never alter existing bookings.

Rental days = `ceil((end - start - grace) / 24h)`, min 1, grace (e.g. 59 min) configurable.

---

## 3. Database schema

### 3.1 Enums
```
staff_role:          owner | manager | agent
vehicle_status:      active | maintenance | retired          -- operational state
transmission:        manual | automatic
fuel_type:           petrol | diesel | hybrid | electric
reservation_status:  pending | confirmed | rejected | cancelled | active | completed | no_show
reservation_source:  website | whatsapp | phone | walk_in | admin
block_kind:          reservation | maintenance | other
location_type:       agency | airport | train_station | hotel_delivery | city
extra_pricing:       per_day | per_rental
document_type:       driver_license | national_id | passport | other
payment_method:      cash | card | transfer
payment_kind:        rental | deposit | deposit_refund | fee
```

### 3.2 Tables

**Staff & config**
| Table | Columns (main) | Notes |
|---|---|---|
| `staff_profiles` | `id` (= auth.users.id), `full_name`, `phone`, `role`, `is_active`, `preferred_locale`, timestamps | Created by invite flow; `is_active=false` instantly revokes access via RLS |
| `company_settings` | single row: `company_name`, `phone`, `whatsapp_number`, `email`, `address jsonb`, `social_links jsonb`, `opening_hours jsonb`, `buffer_minutes`, `grace_minutes`, `min_rental_days`, `max_rental_days`, `min_notice_hours`, `default_deposit_mad`, `terms jsonb` | Editable by owner, so the business can change rules without a developer |

**Fleet & catalogue**
| Table | Columns (main) | Notes |
|---|---|---|
| `vehicle_categories` | `id`, `slug`, `name jsonb`, `sort_order` | Economy, Compact, SUV, Premium, Van |
| `vehicles` | `id`, `slug`, `category_id`, `brand`, `model`, `year`, `plate_number` (unique), `vin`, `color`, `transmission`, `fuel_type`, `seats`, `doors`, `luggage`, `has_ac`, `mileage_km`, `base_daily_rate_mad numeric(10,2)`, `deposit_mad`, `min_driver_age`, `min_license_years`, `description jsonb`, `features text[]`, `status`, `is_published`, `is_featured`, `sort_order`, timestamps, `deleted_at` | Soft delete preserves reservation history. Plate/VIN never exposed publicly (public view excludes them) |
| `vehicle_images` | `id`, `vehicle_id`, `storage_path`, `alt jsonb`, `sort_order`, `is_cover` | Partial unique index: one cover per vehicle |
| `seasonal_rates` | `id`, `vehicle_id` *or* `category_id`, `name`, `period daterange`, `daily_rate_mad` *or* `adjustment_percent`, `min_days` | Exclusion constraint: no overlapping seasons per vehicle/category. Percentage form lets the owner say "Summer: +25 % on SUVs" |
| `duration_discounts` | `id`, `min_days`, `percent` | e.g. 7+ days −10 %, 30+ days −20 % |
| `extras` | `id`, `code`, `name jsonb`, `description jsonb`, `price_mad`, `pricing`, `max_quantity`, `is_active` | Child seat, GPS, extra driver, full insurance |
| `locations` | `id`, `name jsonb`, `type`, `address jsonb`, `city`, `pickup_fee_mad`, `return_fee_mad`, `is_active`, `sort_order` | |

**Customers & reservations**
| Table | Columns (main) | Notes |
|---|---|---|
| `customers` | `id`, `full_name`, `phone` (E.164, unique), `email`, `whatsapp`, `date_of_birth`, `nationality`, `id_document_type`, `id_document_number`, `driver_license_number`, `license_issued_on`, `address`, `city`, `preferred_locale`, `is_blacklisted`, `blacklist_reason`, `notes`, `consent_at`, timestamps | De-duplicated by phone on each website request |
| `customer_documents` | `id`, `customer_id`, `type`, `storage_path`, `uploaded_by`, `created_at` | Private bucket; staff-only |
| `reservations` | `id`, `reference` (e.g. `CRP-7K3QX9`, random, unique), `customer_id`, `vehicle_id`, `pickup_location_id`, `return_location_id`, `start_at`, `end_at`, `status`, `source`, **price snapshot**: `rental_days`, `daily_rate_mad`, `subtotal_mad`, `extras_total_mad`, `fees_mad`, `discount_mad`, `total_mad`, `deposit_mad`; `customer_message`, `flight_number`, `internal_notes`, `locale`, `rejection_reason`, `decided_by`, `decided_at`, `created_by`, timestamps | `check (end_at > start_at)`; indexes on `(status, start_at)`, `(vehicle_id, start_at)` |
| `reservation_extras` | `reservation_id`, `extra_id`, `quantity`, `unit_price_mad`, `total_mad` | Snapshot prices |
| `reservation_status_history` | `id`, `reservation_id`, `from_status`, `to_status`, `changed_by`, `note`, `created_at` | Written only by the transition function |
| `availability_blocks` | see §2.3 | The single source of truth for occupancy |
| `payments` (phase 6) | `id`, `reservation_id`, `kind`, `method`, `amount_mad`, `received_at`, `recorded_by`, `note` | Manual ledger now, CMI-ready later |

**Platform**
| Table | Purpose |
|---|---|
| `audit_log` | `actor_id`, `action`, `entity`, `entity_id`, `before jsonb`, `after jsonb`, `created_at` — filled by triggers on sensitive tables; insert-only, no update/delete policy |
| `rate_limits` | `key` (e.g. `reserve:ip:<hash>`), `window_start`, `count` — used by a `check_rate_limit()` function |

### 3.3 SQL functions (business logic in the DB)
| Function | Callable by | Purpose |
|---|---|---|
| `is_staff()`, `has_role(role[])` | internal (RLS) | Read the caller's active role, `SECURITY DEFINER`, `stable` |
| `get_vehicle_busy_ranges(vehicle_id, from, to)` | anon | Busy ranges only, no PII |
| `search_available_vehicles(start, end, filters)` | anon | Fleet page filtered by dates |
| `quote_reservation(...)` | anon | Server-authoritative price |
| `submit_reservation_request(payload)` | **service role only** | Upsert customer by phone, validate rules (notice, min days, age, blacklist), insert `pending` reservation with price snapshot |
| `transition_reservation(id, to_status, note)` | staff | State machine; manages blocks; writes history |
| `create_admin_reservation(payload)` | staff | Phone/walk-in bookings, can confirm immediately; agreed daily price / discount for managers only |
| `reschedule_reservation(id, start, end)` | staff | Change dates of a pending/confirmed booking; keeps the agreed daily price, recomputes total, moves the block atomically |
| `check_rate_limit(key, max, window)` | service role | Abuse protection |
| `record_payment(payload)` / `void_payment(id, reason)` | staff / managers | Only way to write payments: limits (no overpayment, refunds ≤ paid, deposit refunds ≤ held), receipt numbers, voiding keeps the row |
| `reservation_payment_summary` (view) | staff | Paid, balance, deposit held, status unpaid / partially_paid / paid / refunded |
| `payment_totals(from, to, …)`, `dashboard_summary(months)` | staff | Period totals and dashboard figures, computed from real rows (security invoker: RLS applies) |

Allowed transitions: `pending→confirmed|rejected|cancelled`, `confirmed→active|cancelled|no_show`, `active→completed`. Anything else raises an error.

### 3.4 RLS policy matrix (all tables: RLS **enabled**, default deny)
| Table | anon | ~~agent~~ (retired: no access) | manager | owner |
|---|---|---|---|---|
| vehicles / images / categories / locations / extras | read published/active | read all | full CRUD | full CRUD + hard delete |
| seasonal_rates, duration_discounts | read (via quote fn) | read | CRUD | CRUD |
| customers, customer_documents | — | read/insert/update | read/insert/update | + delete |
| reservations (+ extras, history) | — | read, transitions via fn | same + edit prices | same |
| availability_blocks | — (fn only) | read; maintenance blocks: no | CRUD maintenance | CRUD |
| company_settings | read public fields (view) | read | read | update |
| staff_profiles | — | read own | read all | CRUD |
| audit_log | — | — | read | read |
| reviews | approved only, via `published_reviews()` | — | read; moderate/delete via fn | same |
| review_invitations | — (token checked by fn, SHA-256 only stored) | — | read; create via fn | same |

Storage: `vehicle-images` public read, write = manager+; `customer-documents` private, read/write = staff, served via **signed URLs (60s)**, mime limited to jpg/png/webp/pdf, max 10 MB.

---

## 4. Project folder structure

```
carrental-pro/
├── src/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx                 # <html lang dir>, fonts, providers
│   │   │   ├── (public)/
│   │   │   │   ├── layout.tsx             # header, footer, WhatsApp button
│   │   │   │   ├── page.tsx               # home
│   │   │   │   ├── fleet/page.tsx
│   │   │   │   ├── fleet/[slug]/page.tsx
│   │   │   │   ├── reserve/page.tsx
│   │   │   │   ├── reserve/success/[reference]/page.tsx
│   │   │   │   ├── reservation-status/page.tsx
│   │   │   │   ├── about/ contact/ faq/ terms/ privacy/
│   │   │   ├── admin/
│   │   │   │   ├── login/  forgot-password/  reset-password/  mfa/
│   │   │   │   └── (protected)/
│   │   │   │       ├── layout.tsx         # sidebar, requireStaff()
│   │   │   │       ├── page.tsx           # dashboard
│   │   │   │       ├── reservations/ [id]/ new/
│   │   │   │       ├── calendar/
│   │   │   │       ├── vehicles/ [id]/ new/
│   │   │   │       ├── customers/ [id]/
│   │   │   │       ├── pricing/ extras/ locations/ categories/
│   │   │   │       ├── team/ settings/ audit-log/ account/
│   │   ├── auth/callback/route.ts         # invite / password-reset code exchange
│   │   ├── api/health/route.ts
│   │   ├── api/cron/[job]/route.ts        # reminders, cleanup (CRON_SECRET)
│   │   ├── sitemap.ts  robots.ts  opengraph-image.tsx
│   ├── features/                          # domain modules (vertical slices)
│   │   ├── vehicles/        { components/, actions.ts, queries.ts, schemas.ts, types.ts }
│   │   ├── reservations/
│   │   ├── availability/
│   │   ├── pricing/
│   │   ├── customers/
│   │   ├── calendar/
│   │   ├── staff/
│   │   ├── settings/
│   │   └── notifications/   { emails/ (React Email), whatsapp.ts }
│   ├── components/
│   │   ├── ui/              # shadcn primitives (button, input, dialog, …)
│   │   ├── layout/          # PublicHeader, AdminSidebar, LocaleSwitcher
│   │   └── shared/          # StatusBadge, Money, DateRange, EmptyState, PhoneInput
│   ├── lib/
│   │   ├── supabase/        server.ts · browser.ts · admin.ts (server-only, service role) · proxy.ts
│   │   ├── auth/            require-staff.ts · permissions.ts
│   │   ├── env.ts           # Zod-validated env; build fails if missing
│   │   ├── errors.ts        # DB error → user-friendly i18n message (23P01 etc.)
│   │   ├── dates.ts  money.ts  phone.ts  rate-limit.ts  turnstile.ts
│   ├── i18n/                routing.ts · request.ts · navigation.ts
│   ├── messages/            fr.json · ar.json · en.json
│   ├── types/database.ts    # generated by `supabase gen types`
│   └── proxy.ts             # (middleware) locale + session refresh + admin gate
├── supabase/
│   ├── config.toml
│   ├── migrations/          # 0001_extensions.sql, 0002_enums.sql, 0003_tables.sql, 0004_rls.sql, 0005_functions.sql, 0006_storage.sql, 0007_audit.sql
│   ├── seed.sql             # realistic demo data
│   └── tests/               # pgTAP: rls_*.sql, booking_conflicts.sql, transitions.sql, pricing.sql
├── tests/
│   ├── unit/                # Vitest
│   └── e2e/                 # Playwright (fr, ar-RTL, en; mobile + desktop)
├── public/
├── docs/                    # this file, runbook, owner guide
├── .env.example  eslint.config.mjs  next.config.ts  package.json
```

**Layering rule:** `app/` (UI) → `features/*/actions|queries` (application) → `lib/supabase` (infrastructure). UI components never import the Supabase client directly; `lib/supabase/admin.ts` starts with `import 'server-only'` so a client import fails the build.

---

## 5. Application routes

All pages exist under `/fr`, `/ar`, `/en` (`/` redirects by `Accept-Language`, FR fallback).

### Public
| Route | Purpose | Rendering |
|---|---|---|
| `/{l}` | Home: hero + date search, featured cars, why us, locations, reviews, FAQ teaser | Static + revalidate |
| `/{l}/fleet` | Fleet grid, filters, optional date filter showing only available cars | Dynamic when dates given |
| `/{l}/fleet/[slug]` | Gallery, specs, price, availability calendar, "Reserve" + "Ask on WhatsApp" | ISR, revalidated on edit |
| `/{l}/reserve?vehicle=&from=&to=` | 3-step form: dates & locations → extras → details & consent; live quote | Dynamic |
| `/{l}/reserve/success/[reference]` | Confirmation, summary, WhatsApp button with prefilled reference | Dynamic, no PII beyond first name |
| `/{l}/reservation-status` | Lookup by reference + phone (rate-limited) | Dynamic |
| `/{l}/about`, `/{l}/contact`, `/{l}/faq`, `/{l}/terms`, `/{l}/privacy` | Content & legal | Static |

### Admin (`/{l}/admin/...`)
| Route | Purpose | Min role |
|---|---|---|
| `login`, `forgot-password`, `reset-password`, `mfa` | Authentication | — |
| `/` | Dashboard: pending requests, today's pickups/returns, fleet utilisation, revenue this month | agent |
| `reservations` · `reservations/[id]` · `reservations/new` | List/filter, detail with approve/reject, manual booking | agent |
| `calendar` | Timeline vehicles × days, click to open, create maintenance block | agent (blocks: manager) |
| `vehicles` · `vehicles/new` · `vehicles/[id]` | Fleet CRUD, photos, publish toggle | manager |
| `customers` · `customers/[id]` | Profiles, documents, history, blacklist | agent |
| `pricing` · `extras` · `locations` · `categories` | Catalogue configuration | manager |
| `team` | Invite / deactivate staff, roles | owner |
| `settings` | Company info, WhatsApp, social links, rental rules | owner |
| `audit-log` | Who changed what | manager |
| `account` | Profile, password, MFA enrolment | agent |

### Technical
`/auth/callback` · `/api/health` · `/api/cron/[job]` · `/sitemap.xml` · `/robots.txt` · OG image routes.

---

## 6. UI design system

### 6.1 Principles
1. **Clarity over decoration** — the owner must understand every screen without training.
2. **One primary action per screen** (e.g. big "Approve" / "Reject" on a request).
3. **Status always visible** as colour + icon + word (never colour alone).
4. **Mobile-first** — the owner will approve requests from a phone.
5. **Bilingual-first** — every layout is designed and tested in RTL, not "flipped later".

### 6.2 Tokens (CSS variables, Tailwind v4 `@theme`)
| Token | Value | Use |
|---|---|---|
| `primary` | Majorelle-inspired blue `#2B3FBF` (600) with 50–950 scale | Brand, primary buttons, links |
| `accent` | Saffron/terracotta `#E0782F` | Highlights, price tags, CTA on hero |
| `neutral` | Slate scale | Text, borders, surfaces |
| `success` `#16A34A` · `warning` `#D97706` · `danger` `#DC2626` · `info` `#0284C7` | Feedback |
| Reservation status | pending = amber · confirmed = blue · active = violet · completed = slate · rejected/cancelled = red · no_show = rose · maintenance = grey striped | Badges & calendar bars |
| Radius | 6 / 10 / 16 px | inputs / cards / modals |
| Spacing | 4 px grid | |
| Shadows | 2 levels only | Cards, popovers |
| Dark mode | Admin only (optional, phase 6) | |

### 6.3 Typography
- Latin: **Inter** · Arabic: **IBM Plex Sans Arabic** (excellent legibility, matching weights), loaded with `next/font`, selected per locale.
- Scale: 12 / 14 / 16 (body) / 18 / 20 / 24 / 30 / 36 / 48. Arabic body gets +1 step line-height (1.7).
- Numbers: tabular figures in tables and prices.

### 6.4 RTL rules
- Logical utilities only (`ms-4`, `pe-2`, `start-0`, `text-start`, `rounded-s-md`), enforced by lint.
- Directional icons (arrows, chevrons) get `rtl:-scale-x-100`; non-directional icons never mirror.
- Phone numbers, plates, emails, references rendered in `<bdi dir="ltr">` to avoid scrambling.
- Date picker, carousels and the calendar timeline respect `dir`.

### 6.5 Component inventory
Primitives (shadcn): Button, Input, Textarea, Select, Combobox, Checkbox, Switch, RadioGroup, Dialog, Sheet, Popover, Tooltip, Tabs, Table (TanStack), Badge, Card, Skeleton, Toast (sonner), DropdownMenu, Calendar/DateRangePicker.
Domain: VehicleCard, VehicleGallery, SpecList, PriceTag, AvailabilityCalendar, QuoteSummary, ReservationStepper, StatusBadge, ReservationTimeline, FleetTimeline (calendar), StatCard, ImageUploader (drag & drop, reorder, cover), PhoneInput (+212 default), WhatsAppButton, LocaleSwitcher, ConfirmDialog (plain-language), EmptyState.

---

## 7. Security risks & mitigations

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| S1 | **Service-role key leaked** to the browser | Full DB takeover | Only in `lib/supabase/admin.ts` with `server-only`; never `NEXT_PUBLIC_*`; env validated with Zod; secret scanning in CI; key rotation runbook |
| S2 | **Missing / wrong RLS** | Data leak via public anon key | RLS on every table (migration test fails otherwise), default deny, pgTAP tests per role, Supabase Security Advisor in CI checklist |
| S3 | **Server Actions treated as private** | Unauthorized mutations | Every action: `requireStaff(roles)` + Zod parse; RLS as second wall |
| S4 | **Double booking race** | Two customers, one car | Exclusion constraint + transactional function (§2.3), tested with concurrent pgTAP case |
| S5 | **Price tampering** | Revenue loss | Server-side quote + snapshot; client total ignored |
| S6 | **Spam / bot reservations, form flooding** | Fake bookings, email cost | Turnstile, honeypot, rate limit per IP-hash and phone, max 3 pending per phone, minimum notice |
| S7 | **ID document exposure** (CIN, passport, licence) | Legal (Law 09-08), identity theft | Private bucket, 60s signed URLs, staff-only, retention/purge job, access logged |
| S8 | **IDOR / enumeration** on confirmation & status pages | PII leak | Random non-sequential references; status lookup requires reference **and** phone; minimal data shown |
| S9 | **Account takeover of staff** | Full admin access | Invite-only, public sign-up disabled, strong password policy + leaked-password protection, **MFA mandatory for owner** (enforced via `aal2` in RLS for sensitive tables), `getUser()`/`getClaims()` server-side (never trust `getSession()`), deactivation takes effect immediately |
| S10 | **Insider misuse** | Data tampering | Least-privilege roles, audit log via triggers (insert-only), soft deletes |
| S11 | **XSS** (multilingual/admin-entered content) | Session/data theft | React escaping, no `dangerouslySetInnerHTML` (or sanitize), strict CSP with nonces, `HttpOnly` cookies |
| S12 | **CSRF / open redirect** | Forged actions, phishing | Server Actions origin check (`allowedOrigins`), `SameSite=Lax` cookies, whitelist `next` param in auth callback |
| S13 | **Malicious uploads** | Stored malware, storage abuse | Bucket mime whitelist + size limits, random filenames, images served through transformations, never executed |
| S14 | **Email/WhatsApp injection** | Phishing from company domain | Provider SDK, escaped templates, no user-controlled headers |
| S15 | **Data loss** | Business stoppage | Supabase daily backups (PITR on Pro plan), migrations in git, periodic export |
| S16 | **Vulnerable dependencies** | Supply-chain | Lockfile, Dependabot/Renovate, `npm audit` in CI, pinned versions |
| S17 | **Security headers** | Clickjacking, sniffing | `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS |

---

## 8. Development roadmap

Each phase ends with a demo you approve before the next begins. Estimates assume one full-time developer.

| Phase | Content | Deliverable / acceptance | Est. |
|---|---|---|---|
| **0 — Foundations** | Next.js + TS strict, Tailwind v4, shadcn, ESLint/Prettier (+ RTL lint rule), next-intl with fr/ar/en, fonts, design tokens, env validation, Supabase local (CLI) + cloud project, CI (lint, typecheck, tests) | Empty app running in 3 languages with correct RTL, deployed preview | 3–4 d |
| **1 — Database & Auth** | All migrations (§3), RLS, SQL functions, storage buckets, audit triggers, **seed with realistic demo data** (≈30 Moroccan-market cars: Dacia Logan/Sandero/Duster, Renault Clio, Peugeot 208/2008/3008, Hyundai Accent/Tucson, Kia Picanto, Toyota Yaris, VW Touareg…; locations Casablanca, Marrakech, airports; ~60 reservations), pgTAP tests, staff login, invite flow, role guard, MFA | Owner logs in; tests prove RLS and conflict protection | 5–6 d |
| **2 — Fleet admin** | Vehicles CRUD, image upload/reorder/cover, categories, locations, extras, seasonal rates & discounts | Owner can fully manage the fleet from a phone | 5 d |
| **3 — Public website** | Home, fleet listing + filters, vehicle detail, about/contact/FAQ/legal, SEO (metadata, hreflang, sitemap, OG images, JSON-LD), WhatsApp floating button, social links | Public site live on preview with demo fleet | 5–6 d |
| **4 — Reservation flow** | Date search, availability calendar, live quote, 3-step request form, Turnstile + rate limit, success page, email to customer & admin (3 languages), WhatsApp handoff with reference, status lookup | Customer can request; admin is notified | 5–6 d |
| **5 — Reservation operations** | Reservations list/detail, approve/reject/cancel/pickup/return, manual booking, customers module & documents, calendar timeline + maintenance blocks | Full booking lifecycle; double-booking impossible from UI or API | 7–8 d |
| **6 — Dashboard & admin completion** | KPIs dashboard, team management, company settings, audit log viewer, payments ledger, reminders cron (pickup tomorrow) | Business can run day-to-day without developer | 4–5 d |
| **7 — Hardening & launch** | Security review against §7, CSP/headers, accessibility audit, Lighthouse ≥ 90, Playwright E2E (fr/ar/en, mobile), backups, production deploy, domain & email DNS (SPF/DKIM), owner guide (FR/AR) & training | Production go-live | 5–6 d |

**Total ≈ 8–9 weeks.**

**Post-launch backlog (v2):** CMI online payment / deposit pre-authorisation · WhatsApp Business Cloud API automated notifications · rental contract PDF generation & e-signature · check-in/check-out damage report with photos · maintenance & insurance/vignette/technical-visit expiry alerts · customer accounts · reviews · Google Analytics/Meta Pixel with consent · multi-agency support.

---

## 9. Decisions requiring your confirmation

1. **No customer accounts in v1** — guests reserve with name + phone; customers track via reference + phone.
2. **Pending requests do not block the car**; only confirmed/active reservations and maintenance do.
3. **No online payment in v1** (pay at pickup); payments ledger recorded manually.
4. **Hosting:** Vercel + Supabase EU (Paris). Email: Resend. Anti-spam: Cloudflare Turnstile.
5. **Roles:** owner / manager / agent as described in §3.4.
6. **Default language French**, admin also available in Arabic and English.

---

## 10. Implementation decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-30 | **Next.js 16.4 with Cache Components** (`cacheComponents: true`). Middleware is now `src/proxy.ts`. | Current stable. Public pages prerender to static HTML; authenticated content streams per request behind `<Suspense>`. |
| 2026-11-30 | **Native i18n instead of next-intl.** `src/i18n/` = config, typed translator, server helpers using `next/root-params`. Client components receive already-translated strings as props. A unit test enforces identical keys and `{placeholders}` across fr/ar/en. | No dependency to keep in step with Next's fast-moving caching model; message keys are type-checked (`t("auth.signIn")`). |
| 2026-11-30 | **Supabase "publishable" / "secret" keys** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`). | Supabase's current key model; legacy anon/service_role keys also work in the same variables. |
| 2026-11-30 | **Auth checks always bound to the request** (`getSessionClaims()` awaits `cookies()` first). | Found during build verification: without it, a page could be prerendered with a build-time auth result. |
| 2026-11-30 | **Owner MFA**: RLS requires `aal2` for any staff who enrolled a factor; the app forces owners to enrol (`AUTH_REQUIRE_OWNER_MFA`). | Defense in depth: a stolen owner password alone gives no data access. |
| 2026-11-30 | **Service-role client only importable from `*.server.ts`** (ESLint rule), in addition to `import "server-only"`. | Makes every privileged code path explicit and reviewable. |
| 2026-11-30 | **RTL enforced by ESLint**: physical utilities (`ml-`, `text-left`, `rounded-r`…) are errors. | RTL regressions are caught at commit time, not by users. |
| 2026-11-30 | **DB verification without Docker**: `npm run db:verify` replays every migration + seed in embedded Postgres (PGlite) with a stub of Supabase's `auth`/`storage` schemas, then runs 56 security and booking assertions. pgTAP suite in `supabase/tests` for the real stack. | Fast feedback on any machine; the real-stack suite remains the reference. |
| 2026-12-01 | **Explicit `service_role` table grants** (migration `20261201000100`). | Found by `npm run db:smoke` on the hosted project: current Supabase projects grant no table privileges to API roles by default. `db:verify` now simulates this. |
| 2026-12-01 | **`await connection()` before any auth read.** | The Supabase client reads the clock (token expiry); Cache Components requires request-time code to be declared explicitly. |
| 2026-12-01 | **Hosted dev project `carrental-pro-dev`** (Paris), demo data loaded, auth settings pushed from `supabase/config.jsonc`. `npm run db:smoke` checks it (17 checks). | See docs/SUPABASE_SETUP.md. |
| 2026-12-01 | **Phase 2 rules in Postgres** (migration `20261201000200`): DB-generated unique slugs, plate normalisation, exactly one cover photo (auto-assigned / auto-promoted), atomic `reorder_vehicle_images()`, and archiving refused while a car has upcoming bookings or pending requests. Archived/retired cars are auto-unpublished. | Same principle as bookings: invariants hold whatever client writes. Covered by 11 new `db:verify` assertions. |
| 2026-12-01 | **Photos compressed in the browser, uploaded straight to Storage** (WebP, ≤1600 px, EXIF orientation applied, metadata incl. GPS stripped), then registered by a Server Action that validates the path. | Phone photos (5–12 MB) exceed the 5 MB bucket limit and the 1 MB Server Action limit; measured 2.9 MB → ~100 KB. |
| 2026-12-01 | **Seasonal prices: fixed MAD/day or ± % of base price**, per vehicle or category; overlaps refused by an exclusion constraint and explained in plain language. | Owners think "summer +25 % on SUVs", not per-car price tables. |
| 2026-12-01 | **Moroccan plates rendered with `formatPlate()`** (LRM after the Arabic letter). | The Unicode bidi algorithm otherwise displays `12345-ب-1` as `12345-1-ب`. |
| 2026-12-01 | **Public catalogue cached with `'use cache'`** (anon client, tag `catalogue`, `cacheLife("hours")`), invalidated by admin edits through `updateTag`. Availability cached `minutes` (tag `availability`); date search computed per request. | Home, about, contact, FAQ and legal pages prerender as static HTML; fleet and vehicle pages are a static shell + streamed request data. |
| 2026-12-01 | **Unknown vehicle slugs answer 200 + `noindex`**, not 404. | With Cache Components the shell is streamed before `notFound()` runs (documented Next.js behaviour); the injected `robots: noindex` keeps them out of search results. |
| 2026-12-01 | **"Book" buttons open WhatsApp with a prefilled message** (vehicle + dates) until the Phase 4 online request form replaces them. | The business already books through WhatsApp; no dead ends meanwhile. |
| 2026-12-01 | **Legal pages (terms, privacy) and FAQ are model texts** stored in the dictionaries. | Must be reviewed by the owner and a Moroccan lawyer before launch (Phase 7 checklist). |
| 2026-12-01 | **Public booking pipeline**: Zod → honeypot → Cloudflare Turnstile (fails closed in production without a key) → rate limits (5 / 10 min per IP, 3 / h per phone, HMAC-hashed keys) → `submit_reservation_request` with the server key (`booking.server.ts`). | Visitors still cannot write to the database directly; spam and bots are stopped before it. |
| 2026-12-01 | **Live quote via a Server Action running as `anon`**; price, discounts, fees and availability always come from the database. | The client never sends a price. |
| 2026-12-01 | **Confirmation page gated by an httpOnly cookie** set on submission; status lookup needs reference **and** phone. | Guessing a reference reveals nothing. |
| 2026-12-01 | **E-mails sent with `after()` through Resend's HTTP API** (no SDK); skipped and logged (subject + domain only) when no provider is configured. | A slow or missing provider never blocks or loses a booking. |
| 2026-12-01 | **Phones normalised to E.164** (Moroccan local formats accepted). Customer de-duplication and WhatsApp links rely on it. | `0661…`, `06 61…`, `+212 (0)6…`, `00212…` are the same customer. |
| 2026-12-01 | **`await connection()` before any use of today's date** in pages (fleet search, vehicle calendar, booking form). | Cache Components refuses clock reads during prerendering. |
| 2026-12-01 | **Rebrand to Hidaya Prestige Car** (El Hajeb): black `#101010` / gold `#C6A15B` / white, neutral greys `#F5F5F5` / `#777777`, Saira headings. All colours are tokens in `src/app/globals.css` (`ink`, `gold-50…900`, `mist`, `muted`; Tailwind `slate` remapped to neutral greys). Text on gold is always ink. | One place to change the palette; contrast-safe by construction. |
| 2026-12-01 | **Logo variants generated from the official artwork** by `scripts/brand/build-logo.mjs`: the supplied file has a checkerboard painted in (no real transparency); opacity is derived from colour saturation and the grey un-blended from edges. Original kept in `assets/brand/`. Outputs: gold, white, ink, car mark, app icons. | No CSS filters, no redrawing: exact geometry, crisp on dark and light backgrounds. |
| 2026-12-01 | **Phase 5 rules in Postgres** (migration `20261202000100`): price override on manual bookings restricted to managers (`price_override_forbidden`), `reschedule_reservation()` moves the confirmed block in the same transaction (an overlap raises `23P01` and changes nothing), maintenance blocks carry a `reason`. 11 new `db:verify` assertions. | Staff screens cannot bypass the conflict rules the website obeys. |
| 2026-12-01 | **Forms re-keyed with the submitted values (`formKey()`)** after a Server Action. | React 19 resets uncontrolled forms after an action and `<select>` falls back to its first-mounted option: a failed submission could silently retarget another vehicle on retry. |
| 2026-12-01 | **Phones and e-mails wrapped in `<bdi dir="ltr">` and kept unbroken** in admin lists. | In Arabic, the bidi algorithm otherwise splits a number's last digits onto the next line next to the city. |
| 2026-12-01 | **Payments ledger hardened** (migrations `20261203000100/200`): new values `payment_method.other`, `payment_kind.refund`; receipt numbers `RC-YYYY-000001`; payments written only through `record_payment()` (direct insert revoked); mistakes are *voided* with a reason, never deleted. | Money rules hold whatever the client sends; the history stays complete for the owner and the accountant. |
| 2026-12-01 | **No card data, enforced twice**: a Luhn-checked 13–19 digit run is refused in payment notes/references by a CHECK constraint (`private.contains_card_number`) and by the form. Card payments are recorded as "card (agency terminal)" amounts only; no online payment exists. | PCI scope stays at zero; nothing pretends card payment works online. |
| 2026-12-01 | **Team invitations by one-time link** (`generateLink`, no e-mail sent): the owner shares the link (copy / WhatsApp); it opens `/auth/callback` → choose a password. Deactivation = `is_active=false` (RLS) + Auth ban (no session refresh). Unused invitations can be revoked (account deleted). An owner cannot change their own role or status (`cannot_change_self`). | Supabase's built-in mailer only reaches project members and has tiny limits; automatic e-mails come with Resend (phase 7). |
| 2026-12-01 | **Dashboard figures from the database** (`dashboard_summary`): booked by pickup month, collected net of refunds, utilisation = rented hours / fleet hours this month, to-collect, deposits held. Managers only in the UI. Charts are server-rendered bars with legend, tooltips and a table view; palette gold-600 / charcoal validated for colour-blind separation. | No fictitious statistics; readable without colour. |
| 2026-12-01 | **Company settings edited by the owner** feed the public site (`getCompany`, tag `company-settings`) incl. opening hours (4 translated lines) and booking rules; social links must be `https://` on the network's own domain. | The owner updates the site without a developer. |
| 2026-12-01 | **`APP_ENV` separates development / staging / production** (independent of `NODE_ENV`, unset = production when built). Production refuses Cloudflare test keys and a missing Turnstile secret (forms answer "temporarily unavailable" rather than run unprotected). | A local `next start` is NODE_ENV=production; a forgotten variable on a server fails safe. |
| 2026-12-01 | **Turnstile on every public form** (booking, status lookup, staff login, password reset), verified server-side with per-form `action`, hostname check, one retry, and distinct user messages for missing / invalid / expired-or-used / network / misconfigured. | The widget alone protects nothing; users get an actionable message. |
| 2026-12-01 | **Transactional e-mails through Resend, logged** (`notification_log`, migration `20261204000100`): request acknowledgement, agency alert, confirmation, refusal (with reason), cancellation, staff invitation; black/gold layout, customer's language (RTL for Arabic), plain-text part. Sent after the response (`after()`), never throws; status sent / failed / skipped is visible per booking and on the E-mails page. | A provider outage never loses a booking, and staff can see who was not notified. |
| 2026-12-01 | **Legal texts versioned and marked as drafts** (`src/features/legal`): CGL, CGU, privacy, cookies in fr/ar/en with company details injected from settings; bookings store the accepted CGL/privacy versions. Only strictly necessary cookies → no consent banner. | Honest status until a lawyer approves; proof of what each customer accepted. |
| 2026-12-01 | **Production preparation without launching**: `docs/PRODUCTION.md`, `docs/DEPLOYMENT_CHECKLIST.md`, `npm run check:prod-env` (rules only, never prints values; detects reuse of development keys), `scripts/prod/create-owner.mjs` (first owner, no demo data). | Going live stays the owner's decision, with a verifiable checklist. |
| 2026-12-01 | **Pre-launch round** (migration `20261205000100`): `expenses` (managers only, written via `record_expense()` / `void_expense()`, voided not deleted, audited, card numbers refused), `financial_report(from, to)` (cash-basis revenue − expenses, per month / category / vehicle, deposits apart) and `deposits_held` view. Reports export to real `.xlsx` (`write-excel-file`, 1 dependency, RTL sheets in Arabic) and to PDF through the browser's print engine (print layout on the report page). 14 `db:verify` + 3 smoke assertions. | Server-side PDF libraries mishandle Arabic shaping/RTL; printing the HTML page gives a correct PDF in all three languages with no extra dependency. |
| 2026-12-01 | **Animations in pure CSS**: hero entrance (staggered), logo mark fade + slow drift, gold line sweep, scroll reveal with `animation-timeline: view()` behind `@supports` and `prefers-reduced-motion: no-preference` (no JavaScript, content never hidden when unsupported or printed). Vehicle gallery: arrows, keyboard (mirrored in Arabic), swipe, full-screen `<dialog>`, neighbours-only image loading. | Premium feel without hydration cost or risk of invisible content. |
| 2026-12-01 | **Independent backup** `npm run db:backup` (service key, JSON per table + optional Storage files, git-ignored `backups/`). | The Free plan has no Supabase backups; production also needs Pro-plan daily backups. |
| 2026-12-02 | **One administration space; customer reviews** (migration `20261206000100`): the `agent` role is retired without deleting anything — agent profiles deactivated, Auth sign-in banned and sessions revoked, CHECK `staff_profiles_no_active_agent`, `private.is_staff()` = owner or manager (every RLS policy follows), `admin_update_staff` refuses the role (`role_retired`). Reviews: `review_invitations` (unique per reservation, SHA-256 of a 32-byte token, 30-day expiry, single use; a new link replaces the old), `reviews` (pending → approved/rejected, links and card numbers refused by CHECK, audited), public read only through `published_reviews()` (approved rows, real average and count, no personal data beyond the chosen name). Public form `/{l}/review/[token]` (noindex, Turnstile `review`, 5/h per IP); moderation `/{l}/admin/reviews`; link created from a completed reservation (copy / WhatsApp). 30 `db:verify` assertions. | Verified reviews only, no anonymous posting, nothing invented: the home section stays hidden until a review is approved. |
