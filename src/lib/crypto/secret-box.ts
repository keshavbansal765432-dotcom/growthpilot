import crypto from "node:crypto";

/**
 * Envelope encryption for per-user channel credentials.
 *
 * Threat model: a database dump, a compromised database, or anyone with
 * read access to `channel_connections` must NOT be able to recover the
 * secrets. The ciphertext is only decryptable by this process, which holds
 * the master key from the environment / KMS — never stored in the database.
 *
 * - Master key: `CREDENTIALS_ENCRYPTION_KEY` (32+ random bytes, base64 or hex).
 * - Per-workspace key: HKDF-SHA256(master, salt="growthpilot.credentials.v1",
 *   info="ws:<workspaceId>"). A ciphertext moved to another workspace fails.
 * - AES-256-GCM with a random 96-bit IV and AAD binding the workspace + provider.
 * - Envelope format: `gp1.<iv>.<tag>.<ciphertext>` (base64url).
 * - Rotation: decryption also tries `CREDENTIALS_ENCRYPTION_KEY_PREVIOUS`
 *   (comma separated); encryption always uses the current key.
 *
 * Honest limitation: a running server must decrypt at send time to call the
 * provider APIs. True zero-knowledge is impossible for server-side publishing.
 * What we guarantee is that *data at rest* is useless without the app secret.
 */

const ENVELOPE_PREFIX = "gp1";
const HKDF_SALT = Buffer.from("growthpilot.credentials.v1", "utf8");
const KEY_BYTES = 32;
const KNOWN_PLACEHOLDERS = new Set([
  "change-me-to-32-plus-random-bytes",
  "change-me",
  "changeme",
  "your-key-here",
]);

export type SecretPayload = Record<string, string>;

function decodeKey(raw: string): Buffer {
  const value = raw.trim();
  if (!value) throw new Error("Empty encryption key");
  if (KNOWN_PLACEHOLDERS.has(value.toLowerCase())) {
    throw new Error("CREDENTIALS_ENCRYPTION_KEY is still a placeholder. Generate one with: openssl rand -base64 32");
  }
  if (/^[0-9a-f]{64}$/i.test(value)) return Buffer.from(value, "hex");
  // A 32-byte key base64-encodes to 43–44 chars. Only treat long, alphabet-only
  // strings as base64; otherwise treat the value as a raw passphrase.
  if (value.length >= 43 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) {
    const b64 = Buffer.from(value, "base64");
    if (b64.length >= KEY_BYTES) return b64;
  }
  const utf8 = Buffer.from(value, "utf8");
  if (utf8.length < KEY_BYTES) {
    throw new Error("CREDENTIALS_ENCRYPTION_KEY must be at least 32 bytes (use: openssl rand -base64 32)");
  }
  return utf8;
}

function currentMaster(): Buffer {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (raw) {
    const key = decodeKey(raw);
    if (key.length < KEY_BYTES) throw new Error("CREDENTIALS_ENCRYPTION_KEY must be at least 32 bytes");
    return key;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "CREDENTIALS_ENCRYPTION_KEY is not set. Refusing to store channel credentials unencrypted in production.",
    );
  }
  // Local-dev only: derive a deterministic key so zero-config still works.
  // Production must set a real random key.
  const seed = process.env.AUTH_SECRET ?? "growthpilot-dev-insecure";
  return crypto.createHash("sha256").update(`dev:credentials:${seed}`).digest();
}

function previousMasters(): Buffer[] {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS;
  if (!raw) return [];
  const keys: Buffer[] = [];
  for (const part of raw.split(",")) {
    const value = part.trim();
    if (!value) continue;
    try {
      keys.push(decodeKey(value));
    } catch {
      // A malformed historical key must not break decryption with the current
      // key. Skip it and let authentication decide.
    }
  }
  return keys;
}

function workspaceKey(master: Buffer, workspaceId: string): Buffer {
  const out = crypto.hkdfSync("sha256", master, HKDF_SALT, Buffer.from(`ws:${workspaceId}`, "utf8"), KEY_BYTES);
  return Buffer.from(out);
}

function aad(workspaceId: string, provider: string): Buffer {
  return Buffer.from(`${ENVELOPE_PREFIX}|${workspaceId}|${provider}`, "utf8");
}

export function encryptionMode(): "managed" | "dev-fallback" | "unavailable" {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (raw) {
    try {
      currentMaster();
      return "managed";
    } catch {
      return "unavailable";
    }
  }
  if (process.env.NODE_ENV === "production") return "unavailable";
  return "dev-fallback";
}

export function encryptionReady(): boolean {
  return encryptionMode() !== "unavailable";
}

export function encryptSecret(
  workspaceId: string,
  provider: string,
  payload: SecretPayload,
): string {
  const master = currentMaster();
  const key = workspaceKey(master, workspaceId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad(workspaceId, provider));
  const plaintext = JSON.stringify(payload);
  const ciphertext = Buffer.concat([cipher.update(Buffer.from(plaintext, "utf8")), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [ENVELOPE_PREFIX, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(
    ".",
  );
}

export function decryptSecret<T = SecretPayload>(workspaceId: string, provider: string, envelope: string): T {
  const parts = envelope.split(".");
  if (parts.length !== 4 || parts[0] !== ENVELOPE_PREFIX) {
    throw new Error("Malformed credential envelope");
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ctB64, "base64url");

  const masters = [currentMaster(), ...previousMasters()];
  for (const master of masters) {
    try {
      const key = workspaceKey(master, workspaceId);
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAAD(aad(workspaceId, provider));
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
      return JSON.parse(plaintext) as T;
    } catch {
      // Wrong key or tampered ciphertext — try the next rotation key.
    }
  }
  throw new Error("Could not decrypt credentials: wrong key, tampered data, or workspace mismatch");
}

/** Non-secret hint for the UI, e.g. `meera@acme.com` or `••••7f3a`. */
export function maskHint(value: string | undefined | null): string {
  if (!value) return "";
  if (value.includes("@")) {
    const [user, domain] = value.split("@");
    const head = user.slice(0, 2);
    return `${head}${"•".repeat(Math.max(2, user.length - 2))}@${domain}`;
  }
  return `••••${value.slice(-4)}`;
}
