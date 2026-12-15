/**
 * Initialize the configured database: create every table/index (idempotent)
 * and report what was connected.
 *
 *   npm run db:init
 *
 * Uses DATABASE_URL when set (Postgres). Otherwise falls back to the local
 * embedded PGlite database at .data/pglite.
 */
import { db, query } from "../src/lib/db/client";
import { encryptionMode } from "../src/lib/crypto/secret-box";

async function main() {
  const ex = await db();
  const tables = await query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name",
  );
  const mode = encryptionMode();

  console.log(`database: ${ex.kind}`);
  console.log(`tables:   ${tables.length}`);
  console.log(`crypto:   ${mode}`);
  if (mode === "dev-fallback") {
    console.log("          (local dev key derived from AUTH_SECRET — set CREDENTIALS_ENCRYPTION_KEY for production)");
  }
  if (mode === "unavailable") {
    console.log("          WARNING: set CREDENTIALS_ENCRYPTION_KEY before any user connects a channel.");
  }
  console.log(
    ex.kind === "postgres"
      ? "Postgres ready. Next: npm run seed  (or seed via onboarding)."
      : "PGlite ready. For hosting, set DATABASE_URL to a Postgres instance.",
  );
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
