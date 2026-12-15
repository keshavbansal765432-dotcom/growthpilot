import { execute, one, query } from "@/lib/db/client";
import { decryptSecret, encryptSecret, maskHint, type SecretPayload } from "@/lib/crypto/secret-box";

/** Internal row shape. `credentials_enc` is ciphertext — never send to the client. */
interface ConnectionRow {
  id: string;
  workspace_id: string;
  provider: string;
  status: string;
  credentials: Record<string, any> | null;
  credentials_enc: string | null;
  creds_meta: Record<string, any> | null;
  external_id: string | null;
  display_name: string | null;
  last_ok_at: string | null;
  last_error: string | null;
}

/** Safe, secret-free shape for server-rendered UI. */
export interface ConnectionView {
  provider: string;
  status: string;
  display_name: string | null;
  hint: string | null;
  has_secret: boolean;
  last_ok_at: string | null;
  last_error: string | null;
}

/**
 * Postgres drivers can hand back a `jsonb` value as either an object or a raw
 * JSON string (older rows written through a stringified parameter). Normalise
 * both shapes so the read path is driver-agnostic.
 */
function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

async function getConnectionRow(workspaceId: string, provider: string): Promise<ConnectionRow | null> {
  return one<ConnectionRow>(
    "SELECT * FROM channel_connections WHERE workspace_id = $1 AND provider = $2",
    [workspaceId, provider],
  );
}

function viewFromRow(row: ConnectionRow | null): ConnectionView | null {
  if (!row) return null;
  const meta = parseJson<Record<string, any>>(row.creds_meta, {});
  const hint =
    (typeof meta.hint === "string" && meta.hint) ||
    (typeof meta.handle === "string" && meta.handle) ||
    (typeof meta.user === "string" && maskHint(meta.user)) ||
    (typeof meta.name === "string" && meta.name) ||
    null;
  const legacy = parseJson<Record<string, any>>(row.credentials, {});
  const hasSecret = Boolean(row.credentials_enc) || Object.keys(legacy).length > 0;
  return {
    provider: row.provider,
    status: row.status,
    display_name: row.display_name,
    hint,
    has_secret: row.status === "connected" && hasSecret,
    last_ok_at: row.last_ok_at,
    last_error: row.last_error,
  };
}

export async function getConnectionView(workspaceId: string, provider: string): Promise<ConnectionView | null> {
  return viewFromRow(await getConnectionRow(workspaceId, provider));
}

export async function listConnectionViews(workspaceId: string): Promise<ConnectionView[]> {
  const rows = await query<ConnectionRow>(
    "SELECT * FROM channel_connections WHERE workspace_id = $1",
    [workspaceId],
  );
  return rows.map((r) => viewFromRow(r)).filter((v): v is ConnectionView => Boolean(v));
}

/**
 * Decrypt credentials for the active connection. Also lazily migrates any
 * legacy plaintext row to ciphertext and clears the plaintext column.
 */
export async function getDecryptedCreds(workspaceId: string, provider: string): Promise<SecretPayload | null> {
  const row = await getConnectionRow(workspaceId, provider);
  if (!row || row.status !== "connected") return null;

  if (row.credentials_enc) {
    return decryptSecret<SecretPayload>(workspaceId, provider, row.credentials_enc);
  }

  const legacy = parseJson<SecretPayload>(row.credentials, {});
  if (Object.keys(legacy).length > 0) {
    const enc = encryptSecret(workspaceId, provider, legacy as SecretPayload);
    await execute(
      "UPDATE channel_connections SET credentials_enc=$2, credentials='{}'::jsonb, updated_at=now() WHERE id=$1",
      [row.id, enc],
    );
    return legacy as SecretPayload;
  }
  return null;
}

export async function resolveCreds(
  workspaceId: string,
  provider: "bluesky" | "gmail" | "linkedin",
): Promise<SecretPayload | null> {
  return getDecryptedCreds(workspaceId, provider);
}

export interface SaveConnectionInput {
  workspaceId: string;
  provider: string;
  status: "connected" | "error" | "disconnected" | "pending";
  /** Provide when (re)connecting. Omit to preserve existing ciphertext. */
  secret?: SecretPayload;
  /** Non-secret display metadata: handle, user, name, hint, sub… */
  meta?: Record<string, any>;
  displayName?: string | null;
  externalId?: string | null;
  error?: string | null;
  scopes?: string[];
}

/** Upsert a connection, encrypting the secret before it touches the database. */
export async function saveConnection(input: SaveConnectionInput): Promise<void> {
  const enc = input.secret && Object.keys(input.secret).length > 0
    ? encryptSecret(input.workspaceId, input.provider, input.secret)
    : null;

  await execute(
    `INSERT INTO channel_connections
       (id, workspace_id, provider, status, credentials, credentials_enc, creds_meta, scopes, external_id, display_name, last_ok_at, last_error)
     VALUES ($1,$2,$3,$4,'{}'::jsonb,$5,$6,$7,$8,$9, CASE WHEN $4='connected' THEN now() ELSE NULL END, $10)
     ON CONFLICT (workspace_id, provider) DO UPDATE SET
       status = EXCLUDED.status,
       credentials = '{}'::jsonb,
       credentials_enc = COALESCE(EXCLUDED.credentials_enc, channel_connections.credentials_enc),
       creds_meta = EXCLUDED.creds_meta,
       scopes = EXCLUDED.scopes,
       external_id = COALESCE(EXCLUDED.external_id, channel_connections.external_id),
       display_name = COALESCE(EXCLUDED.display_name, channel_connections.display_name),
       last_ok_at = CASE WHEN EXCLUDED.status = 'connected' THEN now() ELSE channel_connections.last_ok_at END,
       last_error = EXCLUDED.last_error,
       updated_at = now()`,
    [
      `conn_${input.workspaceId}_${input.provider}`.replace(/[^a-zA-Z0-9_]/g, "_"),
      input.workspaceId,
      input.provider,
      input.status,
      enc,
      input.meta ?? {},
      input.scopes ?? [],
      input.externalId ?? null,
      input.displayName ?? null,
      input.error ?? null,
    ],
  );
}

export async function removeConnection(workspaceId: string, provider: string): Promise<void> {
  await execute("DELETE FROM channel_connections WHERE workspace_id = $1 AND provider = $2", [
    workspaceId,
    provider,
  ]);
}
