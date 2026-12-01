# CarRental Pro

Car rental website and fleet management platform for a Moroccan rental company
(20–40 vehicles). Public site in French, Arabic (RTL) and English, with a secure staff dashboard.

- **Architecture, schema, routes, security and roadmap:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage) · Zod

## Status

| Phase | Content | State |
|---|---|---|
| 0 — Foundations | Next.js, Tailwind design tokens, fr/ar/en with RTL, security headers, lint/test tooling | ✅ Done |
| 1 — Database & auth | Schema, RLS, booking functions, double-booking protection, audit, storage, demo data, staff login, 2FA, password reset | ✅ Done |
| 2 — Fleet admin | Vehicles, photos, categories, locations, extras, seasonal prices | ✅ Done |
| 3 — Public website | Home, fleet search, vehicle pages, info & legal pages, SEO, WhatsApp | ✅ Done |
| 4 — Reservation flow | Online request form, live quote, anti-bot, e-mails, status lookup | ✅ Done |
| 5 — Reservation operations | Requests list & workflow, manual bookings, reschedule, customers, calendar, maintenance blocks | ✅ Done |
| 6 — Management | Real-data dashboard, payments & receipts, team invitations, company settings, activity log | ✅ Done |
| 7 — Launch preparation | Turnstile on all public forms, Resend e-mails + log, draft legal pages, production guide & checks | ✅ Done (go-live on your decision: docs/DEPLOYMENT_CHECKLIST.md) |

## Getting started

Requirements: Node.js 22+ (24 recommended).

```bash
npm install
cp .env.example .env.local      # then fill in the values
npm run dev                      # http://localhost:3000
```

The public pages run without a database. The staff area (`/fr/admin`) needs Supabase.

### Option A — local Supabase (needs Docker Desktop)

```bash
npx supabase start     # starts Postgres/Auth/Storage, applies migrations + demo data
npx supabase status    # copy the API URL, publishable key and secret key into .env.local
```

Demo staff accounts are created by [supabase/seed.sql](supabase/seed.sql) (see the header of that file
for the e-mails and the shared development password). They exist **only** in your local database.

### Option B — hosted Supabase project (current setup)

Step-by-step guide for the development project: **[docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)**.
For a future production project, the differences are:

1. Create a separate project (region **EU West – Paris** recommended for Morocco).
2. `npx supabase link --project-ref <ref>` then `npx supabase db push --remote` to apply the migrations.
   Do **not** use `--include-seed` in production.
3. Copy the project URL, publishable key and secret key into `.env.local` (or the hosting provider's env settings).
4. In **Authentication → Sign In / Providers**: disable "Allow new users to sign up".
   In **Authentication → URL Configuration**: set the Site URL and add `<site>/auth/callback` as a redirect URL.
5. Create the first owner: **Authentication → Users → Add user** (with a strong password), then in the SQL editor:

   ```sql
   insert into public.staff_profiles (id, full_name, role)
   select id, 'Owner full name', 'owner' from auth.users where email = 'owner@yourcompany.ma';
   ```

   On first sign-in the owner is asked to enable two-step verification.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js development, production build, production server |
| `npm run typecheck` | Generates route types and runs TypeScript |
| `npm run lint` | ESLint, including the **RTL rule** (no `ml-`/`mr-`/`text-left`…) and the service-role import rule |
| `npm test` | Unit tests (Vitest): translations parity, formatting, error mapping, redirects, validation |
| `npm run db:verify` | Replays all migrations + seed in embedded Postgres and runs 117 security/booking/fleet/finance assertions — **no Docker needed** |
| `npm run db:smoke` | Read-only checks against the hosted project in `.env.local` |
| `npm run db:test:remote` | pgTAP suite on the hosted project, all changes rolled back (no Docker) |
| `npm run db:backup` | Independent export of every table (+ Storage files with `--with-files`) to the git-ignored `backups/` folder. Contains personal data: store encrypted |
| `npm run db:test` | pgTAP suite against the local Supabase stack (Docker) |
| `npm run db:types` | Regenerates TypeScript types from the local database |
| `npm run check` | typecheck + lint + tests + db:verify |

## Project layout

```
src/
  app/[locale]/(public)/        public website (static, prerendered per language)
  app/[locale]/admin/(auth)/    login, forgot/reset password, 2FA challenge
  app/[locale]/admin/(protected)/  staff area (dashboard, reservations, customers, calendar, maintenance, fleet, account)
  app/auth/callback/            Supabase e-mail link handler (invite, recovery)
  features/<domain>/            actions (Server Actions), queries, schemas, components
  components/ui|layout|shared/  design system
  lib/supabase/                 server (user), public (anon), admin (service role, restricted)
  lib/auth/                     data-access layer: requireStaff(), roles, safe redirects
  i18n/ + messages/             fr / ar / en dictionaries and typed translator
  proxy.ts                      locale routing + admin session refresh
supabase/
  migrations/                   schema, RLS, booking functions, audit, storage
  seed.sql                      realistic demo data (local only)
  tests/                        pgTAP
scripts/db/verify.mjs           Docker-free database verification
```

## Security rules for contributors

1. Never put a secret in a `NEXT_PUBLIC_*` variable.
2. Every new table: `enable row level security` + explicit grants (Supabase grants everything to API roles by default).
3. Every Server Action: validate with Zod and check the role — actions are public endpoints.
4. Booking state changes only through `transition_reservation()`; prices only from `quote_reservation()`.
5. Use logical Tailwind utilities (`ms-`, `pe-`, `start-`, `text-start`) so Arabic mirrors correctly.
