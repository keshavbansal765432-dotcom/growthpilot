/**
 * Prove the full credential path: save a secret (encrypted), read it back
 * decrypted, and make the dispatcher actually use it.
 *
 *   npx tsx scripts/verify-credentials.ts
 *
 * Uses a deliberately invalid Bluesky app password. A correct result is a
 * provider authentication failure — NOT "not connected". That proves the
 * dispatcher resolved and decrypted the stored ciphertext.
 */
import { execute, one, query } from "../src/lib/db/client";
import { encryptionMode } from "../src/lib/crypto/secret-box";
import { getDecryptedCreds, removeConnection, saveConnection } from "../src/lib/publishing/creds";
import { publishScheduledPost } from "../src/lib/publishing/dispatcher";
import { id } from "../src/lib/utils/ids";

async function main() {
  const ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (!ws) throw new Error("no workspace — run npm run seed first");
  console.log(`crypto mode: ${encryptionMode()}`);

  const secret = { handle: "growthpilot-verify.bsky.social", app_password: "not-a-real-app-password" };
  await saveConnection({
    workspaceId: ws.id,
    provider: "bluesky",
    status: "connected",
    secret,
    meta: { handle: secret.handle },
    displayName: secret.handle,
  });

  const row = await one<{ credentials_enc: string | null; credentials: any }>(
    "SELECT credentials_enc, credentials FROM channel_connections WHERE workspace_id=$1 AND provider='bluesky'",
    [ws.id],
  );
  const sealed = Boolean(row?.credentials_enc?.startsWith("gp1."));
  const noPlaintext = !JSON.stringify(row).includes(secret.app_password);
  console.log(`stored sealed: ${sealed ? "OK" : "FAIL"} · no plaintext: ${noPlaintext ? "OK" : "FAIL"}`);

  const resolved = await getDecryptedCreds(ws.id, "bluesky");
  console.log(`decrypted for owner: ${resolved?.app_password === secret.app_password ? "OK" : "FAIL"}`);

  const asset = await one<{ id: string }>("SELECT id FROM content_assets WHERE workspace_id=$1 LIMIT 1", [ws.id]);
  if (!asset) throw new Error("no content asset — run npm run seed first");
  const postId = id("post");
  await execute(
    `INSERT INTO scheduled_posts (id, workspace_id, asset_id, channel, scheduled_for, status)
     VALUES ($1,$2,$3,'bluesky',now(),'queued')`,
    [postId, ws.id, asset.id],
  );

  const result = await publishScheduledPost(ws.id, postId, { force: true, actor: "user" });
  const usedCreds = result.status === "failed" && result.error && !/not connected/i.test(result.error);
  console.log(`dispatcher used stored secret: ${usedCreds ? "OK" : "FAIL"}`);
  console.log(`  status: ${result.status} · error: ${(result.error ?? "").slice(0, 90)}`);

  await execute("DELETE FROM scheduled_posts WHERE id=$1", [postId]);
  await removeConnection(ws.id, "bluesky");
  const left = await query("SELECT provider FROM channel_connections WHERE workspace_id=$1", [ws.id]);
  const ok = sealed && noPlaintext && resolved && usedCreds && left.length === 0;
  console.log(`cleanup: ${left.length === 0 ? "OK" : "FAIL"}`);
  console.log(ok ? "\nPASS" : "\nFAIL");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
