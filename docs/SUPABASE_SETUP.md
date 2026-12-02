# Hosted Supabase setup

This project uses **one hosted Supabase project for development/staging** (with demo data).
A separate, clean **production** project is created at launch (Phase 7) — never load demo data there.

Time needed: about 15 minutes.

---

## 1. Create the project (in your browser)

1. Sign in at <https://supabase.com/dashboard> (create an account if needed).
2. **New project**
   - Name: `carrental-pro-dev`
   - Database password: click **Generate**, then store it in your password manager — the CLI asks for it.
   - Region: **West EU (Paris)** — closest to Morocco.
   - Plan: Free is enough for development.
3. Wait until the project is ready (~2 minutes).

## 2. Put the keys in `.env.local`

Dashboard → **Project Settings → API Keys** (and **Data API** for the URL).

Create `.env.local` at the project root by copying `.env.example`, then fill in:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, e.g. `https://abcdefgh.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Publishable key** (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | **Secret key** (`sb_secret_…`) — click *Reveal*. Never share it, never commit it. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` for now |
| `AUTH_REQUIRE_OWNER_MFA` | `true` |

`.env.local` is already ignored by Git.

## 3. Connect the CLI and create the database (in a terminal, project folder)

```powershell
npx supabase login
```
Opens the browser to authorise the CLI.

```powershell
npx supabase link --project-ref <your-project-ref>
```
The project ref is the `abcdefgh` part of the project URL. Enter the database password when asked.

```powershell
npx supabase db push --remote --include-seed
```
Applies the 5 migrations **and the demo data** (30 cars, 40 customers, reservations, 3 demo staff accounts).
`--include-seed` is for this development project only.

## 4. Apply the secure auth settings

```powershell
npx supabase config diff
npx supabase config push
```
Shows the differences, then asks for confirmation. It applies the settings from
`supabase/config.jsonc`: **public sign-up disabled**, passwords ≥ 10 characters with upper/lower case
and digits, **authenticator-app 2FA enabled**, and the `/auth/callback` redirect URLs.

## 5. Check everything

```powershell
npm run db:smoke
```
Runs read-only checks against the hosted project with your keys (public access is locked down,
prices are computed, staff permissions apply, sign-up is closed).

```powershell
npx supabase test db --remote
```
Runs the pgTAP suite on the hosted database inside a transaction that is rolled back (no data kept).

Then `npm run dev`, open <http://localhost:3000/fr/admin> and sign in with a demo account
(e-mails and password in the header of `supabase/seed.sql`). The owner account is asked to set up 2FA first.

---

## Good to know

- **Demo accounts have a public password** (it is in the repository). Acceptable only because this
  project holds fake data. Never put real customer data in the development project, and change the three
  demo passwords (Mon compte → Changer le mot de passe) if the project URL is shared. After changing the
  manager password, add `SMOKE_AGENT_PASSWORD=…` (the demo manager's password; the variable keeps its old
  name) to `.env.local` so `npm run db:smoke` can still sign in. The demo agent is retired and stays blocked.

- **E-mails (password reset, invitations):** Supabase's built-in mailer is for testing only — it sends a
  few e-mails per hour and only to members of your Supabase organisation. Before real staff use it, configure
  a custom SMTP sender (Authentication → Emails → SMTP), e.g. Resend or Brevo. Planned for Phase 6/7.
- **Free projects pause** after a week without activity; resume them from the dashboard.
- **Backups:** the Free plan has no point-in-time recovery. Production should use the Pro plan (Phase 7).
- **Morocco data protection (Law 09-08):** hosting personal data in the EU is a cross-border transfer —
  declare it to the CNDP before going live.
