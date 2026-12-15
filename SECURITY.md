# Security model — channel credentials

GrowthPilot stores each user's social/email credentials **encrypted at rest**.
This document states exactly what is protected, what is not, and how to operate
it safely. No hand-waving.

## What users add (never in `.env`)

Each account connects its own channels in **Settings → Channel credentials** (or
`/connections`):

- **Gmail** — address + 16-char app password
- **Bluesky** — handle + app password
- **LinkedIn** — member access token (`openid profile w_member_social`)

These are per-user secrets. The host does not configure them. A new user can
sign up on the hosted app and connect their own channels without anyone editing
server files.

Account creation is independent of channel keys: `/login → Create my workspace`
starts a private cookie-bound workspace, and Google sign-in is optional for
durable cross-device access. Neither path uses a host-wide social credential.

## How they are stored

```
plaintext secret
      │
      ▼
HKDF-SHA256(master, info="ws:<workspaceId>")  → per-workspace key
      │
      ▼
AES-256-GCM(random 12-byte IV, AAD="gp1|<workspace>|<provider>")
      │
      ▼
"gp1.<iv>.<authTag>.<ciphertext>"   stored in channel_connections.credentials_enc
```

- **Master key** — `CREDENTIALS_ENCRYPTION_KEY`, a host environment secret
  (32+ random bytes). It is **never** written to the database.
- **Per-workspace key** — derived with HKDF, so two workspaces never share a key.
- **AAD binding** — a ciphertext copied to another workspace or provider fails
  authentication and will not decrypt.
- **Rotated keys** — decryption also tries `CREDENTIALS_ENCRYPTION_KEY_PREVIOUS`
  (comma-separated); new writes always use the current key.
- **Legacy rows** — any old plaintext row is encrypted and its plaintext column
  cleared on first read (`credentials` stays `'{}'`).

The non-secret account identifier (email, handle, LinkedIn name) is stored in
`creds_meta` only for display. The app password / token is never stored there.

## What an attacker with the database gets

| Scenario | Result |
| --- | --- |
| Full database dump / stolen backup | Ciphertext, IV, auth tag. **No usable secret.** |
| Read access to `channel_connections` | Same. Decryption requires the host master key. |
| Copy a row into another workspace | Fails — key and AAD are workspace-bound. |
| Tamper with ciphertext | Fails — GCM authentication rejects it. |
| Logs, audit trail, UI | Only display metadata; secrets are never logged or sent to the client. |

## The honest limitation

A server that publishes on the user's behalf must **decrypt the key at send
time** to call Gmail/Bluesky/LinkedIn. So:

- **At rest** — a leaked database is useless without the master key.
- **At runtime** — the app process can decrypt while it is running and sending.

There is no way to both (a) have the server publish automatically and (b) make
the server mathematically unable to read the key. True zero-knowledge would
require the user's browser to hold the key and perform every API call, which
breaks scheduling, autopilot, and background publishing.

If you need stronger separation than "secret in the app environment":

1. Move `CREDENTIALS_ENCRYPTION_KEY` into a **KMS/HSM** (AWS KMS, GCP KMS, Vault)
   and have the app call `Decrypt` at send time. The key then never sits in the
   app's memory or environment.
2. Use short-lived OAuth tokens and refresh them via the provider, so a stolen
   token has a small blast radius.
3. Run publishing in an isolated worker with least-privilege DB access.

## Operational checklist

- [ ] `AUTH_SECRET` is a long random value.
- [ ] `CREDENTIALS_ENCRYPTION_KEY` is set on the host and backed up **outside**
      the database. Losing it makes all stored credentials unrecoverable (users
      simply reconnect).
- [ ] `DATABASE_URL` uses TLS (`sslmode=require` / `DATABASE_SSL=require`).
- [ ] Database backups are encrypted and access-controlled.
- [ ] To rotate: set the new `CREDENTIALS_ENCRYPTION_KEY`, put the old key in
      `CREDENTIALS_ENCRYPTION_KEY_PREVIOUS`, run `npm run creds:rotate`, then
      remove the previous key and restart. The rotation script stages every
      decryption before writing, so a wrong key aborts without partial updates.
- [ ] Never log request bodies, connection rows, or environment variables.
- [ ] In production, the app refuses to store credentials if
      `CREDENTIALS_ENCRYPTION_KEY` is missing.
- [ ] Rate-limit sign-in and the public capture endpoint at the edge/proxy.

## Verify it yourself

```bash
# Round-trip, workspace binding, no plaintext, legacy migration, rotation
npm run verify:encryption

# Prove the dispatcher decrypts at send time (fake password → auth error)
npm run verify:credentials

# Inspect the table directly — you should only see gp1.… envelopes
psql "$DATABASE_URL" -c "select provider, status, left(credentials_enc, 24) from channel_connections;"
```
