# GrowthPilot

An AI marketing autopilot with an **explainable** growth core. It generates and
publishes content, scores every lead with a reason for each point, builds a
step-by-step growth plan cited by your own data, and **revises the plan when you
tell it what actually happened.**

Built with Next.js 15, React 19, TypeScript, Tailwind, and Postgres. Runs with
**zero API keys** — every AI feature has a deterministic fallback, and each user
adds their own channel credentials inside the app.

## Quick start (local)

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET + CREDENTIALS_ENCRYPTION_KEY
npm run dev                 # http://localhost:3000
```

Generate the two host secrets once (the example values are placeholders and are
rejected by the app):

```bash
openssl rand -base64 48     # → AUTH_SECRET
openssl rand -base64 32     # → CREDENTIALS_ENCRYPTION_KEY
```

Open `/login` and choose:

- **Create my workspace** — a private, cookie-bound workspace; runs the 7-step
  onboarding wizard, then you add your own channels.
- **Continue with Google** — durable sign-in across devices (optional to configure).
- **Enter demo workspace** — seeded 60-lead pipeline, diagnostics, plan v1.

With no `DATABASE_URL` the app uses embedded Postgres (**PGlite**) at
`.data/pglite`. For a real local Postgres without Docker, see [Database](#database).

```bash
npm run seed                      # create/replace demo workspace + pipeline
npm run smoke                     # table + data counts
npm run verify:plan               # exercise the report → revise loop
npm run verify:encryption         # prove credentials are encrypted at rest
npm run verify:credentials        # prove the dispatcher decrypts at send time
```

## The loop that defines the product

1. **Dashboard** — growth score with four drivers, funnel, findings, queue, digest.
2. **Leads → lead** — Score Inspector: a waterfall whose factor points **sum to
   the score**, plus "why not higher" and "next best action".
3. **Growth** — 7 deterministic detectors, each citing the metric and sample leads.
4. **Growth → Plan** — 8-week cited plan. **Run** a step, then **Report** actuals.
5. **Revise** — a new plan version is saved with a diff; each change states its reason.
6. **Content → Calendar** — brief → 6 channel assets → schedule/publish, real APIs,
   approval or auto policy, 30-minute undo.

## Channel credentials live in the app, not `.env`

No Gmail, Bluesky, or LinkedIn keys belong in the server environment. Each user
connects their own in **Settings → Channel credentials** (or `/connections`):

| Channel | What the user pastes |
| --- | --- |
| Gmail | address + 16-char app password |
| Bluesky | handle + app password |
| LinkedIn | member access token (`openid profile w_member_social`) |

Secrets are **encrypted at rest** with AES-256-GCM using a per-workspace key
derived from a host-only master key. A database dump alone cannot read them, and
a ciphertext cannot be moved to another workspace. See [`SECURITY.md`](./SECURITY.md)
for the threat model and its one honest limitation (the server decrypts at send time).

Required host secret:

```bash
openssl rand -base64 32     # → CREDENTIALS_ENCRYPTION_KEY
```

If it is missing in production, the app **refuses** to store credentials.

## Database

The app speaks Postgres through a thin typed SQL layer and auto-creates its
schema on first connection. Three ways to run it:

**Local Postgres without Docker** (uses installed PostgreSQL binaries)

```bash
npm run db:local:up   # initdb (first run) + start on 127.0.0.1:55432
# set in .env:
# DATABASE_URL=postgres://growthpilot@127.0.0.1:55432/growthpilot
npm run db:init       # create tables, report DB + crypto status
npm run seed          # optional demo data
npm run dev
npm run db:local:down # stop it when finished
```

Data lives in `.data/pgdata` (gitignored). Local trust auth — development only.

**Docker Postgres**

```bash
npm run db:up         # docker compose up -d db  (Postgres 16)
# set in .env:
# DATABASE_URL=postgres://growthpilot:growthpilot@localhost:5432/growthpilot
npm run db:init
```

**Hosted Postgres** (Neon, Supabase, RDS, Railway…) — set:

```bash
DATABASE_URL=postgres://user:pass@host:5432/db?sslmode=require
DATABASE_SSL=require          # if your provider needs TLS without sslmode
```

**Embedded PGlite** — if `DATABASE_URL` is empty, the app uses
`.data/pglite`. Zero setup, single-process; good for demos, not for multi-instance hosting.

## Neon setup

This project can use Neon's pooled PostgreSQL connection through the existing
`postgres.js` adapter. Keep the connection URL in the ignored `.env.local`
(or `.env` for scripts that explicitly load that file); never commit it.

For a Neon branch, configure:

```dotenv
DATABASE_URL=postgresql://...-pooler.../neondb?sslmode=require
DATABASE_SSL=require
NEON_AUTH_BASE_URL=https://...neonauth.../neondb/auth
NEON_AUTH_JWKS_URL=https://...neonauth.../neondb/auth/.well-known/jwks.json
NEON_REALTIME_URL=https://...rt.../
NEON_REALTIME_SECRET=server-only-secret
NEXT_PUBLIC_NEON_REALTIME_URL=$NEON_REALTIME_URL
```

Use `npm run db:neon:init` to create the app schema against `.env.local`, then
`npm run smoke:neon` to inspect tables and seeded workspace data. The regular
`db:init` and `smoke` scripts continue to load `.env`.

The current app uses its own HMAC-cookie session implementation and optional
Google OAuth. Neon Auth is provisioned on the branch, but the app's login has
**not** been migrated to Managed Better Auth. Neon Realtime is enabled for
`http://localhost:3000`; a browser subscription/client has not yet been
implemented. Do not expose `NEON_REALTIME_SECRET` to client code. These are
deliberate boundaries rather than claims of completed end-to-end
Auth/Realtime integration.

## Stack

- **Next.js 15 App Router** · server components read the DB, server actions mutate.
- **Postgres** via `postgres.js`, or embedded **PGlite** for local zero-config.
- **AES-256-GCM** credential vault with per-workspace HKDF keys.
- **Tailwind 3** with a custom dark palette.
- **AI**: Gemini 2.5 Flash, Groq fallback, zod-validated — prose only, never the score.
- **Publishing**: Bluesky (AT Protocol), Gmail (SMTP), LinkedIn (member token).
  Instagram shows an honest "pending app review" status.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` / `start` | Production build / serve |
| `npm run db:init` | Create schema, print DB + encryption status |
| `npm run db:local:up` / `db:local:down` | Start/stop local Postgres without Docker |
| `npm run db:up` / `db:down` | Start/stop local Postgres (Docker) |
| `npm run seed` | Create or replace the demo workspace + pipeline |
| `npm run smoke` | Print table + data counts |
| `npm run worker` | Scheduler ticking `/api/cron/tick` every 60s |
| `npm run db:reset` | Delete embedded PGlite only (refuses when `DATABASE_URL` is set) |
| `npm run verify:plan` | Exercise execute → report → revise |
| `npm run verify:encryption` | Round-trip, workspace binding, no plaintext, rotation |
| `npm run verify:credentials` | Dispatcher resolves and uses encrypted credentials |
| `npm run creds:rotate` | Re-encrypt stored credentials under a new master key |
| `npm run typecheck` | `tsc --noEmit` |

## Configuration

```
AUTH_SECRET                        # session cookie signing
CREDENTIALS_ENCRYPTION_KEY         # REQUIRED in production; encrypts user secrets
CREDENTIALS_ENCRYPTION_KEY_PREVIOUS# optional, only during key rotation
DATABASE_URL, DATABASE_SSL         # Postgres (omit for PGlite)
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   # optional durable sign-in; not a channel key
GEMINI_API_KEY, GROQ_API_KEY       # optional platform AI prose
CRON_SECRET                        # protect /api/cron/tick
DEMO_EMAIL                         # optional, demo login identity
APP_URL                            # base URL for OAuth + redirects
```

## Documentation

- [`plan.md`](./plan.md) — full spec, architecture, data model, scoring model,
  AI contracts, phases, verification.
- [`SECURITY.md`](./SECURITY.md) — credential encryption, threat model, rotation, ops checklist.
- [`DEMO.md`](./DEMO.md) — Kettle Coffee persona and the 7-minute stage script.
- `/model-card` — in-app explanation of the scoring model.

## Demo safety

**Settings → Demo data → Reset demo data** re-seeds the workspace, re-scores,
re-runs diagnostics, and regenerates plan v1. Or `POST /api/replay`. Useful if a
live demo drifts or to restart the report → revise story from a clean state.
