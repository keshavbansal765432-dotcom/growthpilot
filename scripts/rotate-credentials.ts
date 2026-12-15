/**
 * Re-encrypt every stored channel credential with the current master key.
 *
 * Rotation procedure:
 *   1. Generate a new key:            openssl rand -base64 32
 *   2. Set CREDENTIALS_ENCRYPTION_KEY to the NEW key.
 *   3. Set CREDENTIALS_ENCRYPTION_KEY_PREVIOUS to the OLD key.
 *   4. Run:                           npx tsx scripts/rotate-credentials.ts
 *   5. Remove CREDENTIALS_ENCRYPTION_KEY_PREVIOUS and restart the app.
 *
 * Rows that cannot be decrypted with the current or previous keys abort the
 * whole run without partial writes, so a wrong key never destroys data.
 */
import { execute, query } from "../src/lib/db/client";
import { decryptSecret, encryptSecret, encryptionMode } from "../src/lib/crypto/secret-box";

interface Row {
  id: string;
  workspace_id: string;
  provider: string;
  credentials_enc: string;
}

async function main() {
  if (encryptionMode() !== "managed") {
    throw new Error("Set CREDENTIALS_ENCRYPTION_KEY (the new key) before rotating.");
  }
  if (!process.env.CREDENTIALS_ENCRYPTION_KEY_PREVIOUS) {
    throw new Error(
      "Set CREDENTIALS_ENCRYPTION_KEY_PREVIOUS to the old key so existing rows can be decrypted.",
    );
  }

  const rows = await query<Row>(
    "SELECT id, workspace_id, provider, credentials_enc FROM channel_connections WHERE credentials_enc IS NOT NULL",
  );
  console.log(`rows to re-encrypt: ${rows.length}`);

  // Stage first: fail before writing anything if any row is unreadable.
  const staged = rows.map((row) => {
    const plaintext = decryptSecret<Record<string, string>>(row.workspace_id, row.provider, row.credentials_enc);
    return { id: row.id, envelope: encryptSecret(row.workspace_id, row.provider, plaintext) };
  });

  for (const item of staged) {
    await execute("UPDATE channel_connections SET credentials_enc=$2, updated_at=now() WHERE id=$1", [
      item.id,
      item.envelope,
    ]);
  }

  console.log(`re-encrypted ${staged.length} row(s) with the current key.`);
  console.log("Remove CREDENTIALS_ENCRYPTION_KEY_PREVIOUS and restart the app.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
