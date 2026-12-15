import { execute, one, query } from "../src/lib/db/client";
import { decryptSecret, encryptSecret, encryptionMode } from "../src/lib/crypto/secret-box";
import { getDecryptedCreds, removeConnection, saveConnection } from "../src/lib/publishing/creds";

async function main() {
  const ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (!ws) throw new Error("no workspace");
  const other = "ws_other_workspace_for_test";
  console.log(`crypto mode: ${encryptionMode()}`);

  // 1) pure round-trip + workspace binding
  const secret = { user: "owner@gmail.com", app_password: "abcd efgh ijkl mnop" };
  const envelope = encryptSecret(ws.id, "gmail", secret);
  console.log(`envelope: ${envelope.slice(0, 40)}…  (len ${envelope.length})`);
  const back = decryptSecret<typeof secret>(ws.id, "gmail", envelope);
  console.log(`round-trip: ${back.user === secret.user && back.app_password === secret.app_password ? "OK" : "FAIL"}`);
  try {
    decryptSecret(other, "gmail", envelope);
    console.log("workspace binding: FAIL (decrypted in wrong workspace)");
  } catch {
    console.log("workspace binding: OK (refused in another workspace)");
  }

  // 2) persist through saveConnection and prove the DB has no plaintext
  await saveConnection({
    workspaceId: ws.id,
    provider: "gmail",
    status: "connected",
    secret,
    meta: { user: secret.user },
    displayName: secret.user,
  });
  const row = await one<{ credentials_enc: string | null; credentials: any; creds_meta: any }>(
    "SELECT credentials_enc, credentials, creds_meta FROM channel_connections WHERE workspace_id=$1 AND provider='gmail'",
    [ws.id],
  );
  const raw = JSON.stringify(row);
  const leaked = raw.includes(secret.app_password);
  console.log(`db secret leaked: ${leaked ? "FAIL" : "no (ciphertext only; email is stored as a display id)"}`);
  console.log(`stored prefix: ${row?.credentials_enc?.slice(0, 16)}…  legacy credentials: ${JSON.stringify(row?.credentials)}`);

  // 3) resolve creds (server-side decryption path)
  const resolved = await getDecryptedCreds(ws.id, "gmail");
  console.log(`resolved: ${resolved?.user === secret.user ? "OK" : "FAIL"}`);

  // 4) legacy plaintext row is migrated on read
  await execute(
    `INSERT INTO channel_connections (id, workspace_id, provider, status, credentials, credentials_enc)
     VALUES ($1,$2,'bluesky','connected',$3,NULL)
     ON CONFLICT (workspace_id, provider) DO UPDATE SET status='connected', credentials=$3, credentials_enc=NULL`,
    [`conn_legacy_${ws.id}`, ws.id, { handle: "legacy.bsky.social", app_password: "legacy-pass" }],
  );
  const migrated = await getDecryptedCreds(ws.id, "bluesky");
  const legacyRow = await one<{ credentials_enc: string | null; credentials: any }>(
    "SELECT credentials_enc, credentials FROM channel_connections WHERE workspace_id=$1 AND provider='bluesky'",
    [ws.id],
  );
  console.log(
    `legacy migrate: ${migrated?.app_password === "legacy-pass" && legacyRow?.credentials_enc && JSON.stringify(legacyRow.credentials) === "{}" ? "OK" : "FAIL"}`,
  );

  // 5) placeholder keys are rejected
  const saved = process.env.CREDENTIALS_ENCRYPTION_KEY;
  process.env.CREDENTIALS_ENCRYPTION_KEY = "change-me-to-32-plus-random-bytes";
  try {
    encryptSecret(ws.id, "gmail", secret);
    console.log("placeholder key: FAIL (accepted)");
  } catch {
    console.log("placeholder key: OK (rejected)");
  }
  process.env.CREDENTIALS_ENCRYPTION_KEY = saved;

  // 6) rotation: decrypt with previous key, write with current, drop previous
  const crypto = await import("node:crypto");
  const newKey = crypto.randomBytes(32).toString("base64");
  process.env.CREDENTIALS_ENCRYPTION_KEY = newKey;
  process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS = saved;
  const rotated = decryptSecret<typeof secret>(ws.id, "gmail", envelope);
  const rotatedEnvelope = encryptSecret(ws.id, "gmail", rotated);
  delete process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS;
  const afterRotation = decryptSecret<typeof secret>(ws.id, "gmail", rotatedEnvelope);
  console.log(
    `rotation: ${afterRotation.app_password === secret.app_password ? "OK (old row re-encrypted under new key)" : "FAIL"}`,
  );
  process.env.CREDENTIALS_ENCRYPTION_KEY = saved;

  // 7) a malformed previous key is skipped, not fatal
  process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS = "not-a-valid-key";
  const stillReadable = decryptSecret<typeof secret>(ws.id, "gmail", envelope);
  console.log(`bad previous key: ${stillReadable.app_password === secret.app_password ? "OK (ignored)" : "FAIL"}`);
  delete process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS;

  // cleanup test rows
  await removeConnection(ws.id, "gmail");
  await removeConnection(ws.id, "bluesky");
  const left = await query("SELECT provider FROM channel_connections WHERE workspace_id=$1", [ws.id]);
  console.log(`cleanup: ${left.length === 0 ? "OK" : "rows remain"}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
