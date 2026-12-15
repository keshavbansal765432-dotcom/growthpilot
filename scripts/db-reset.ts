/**
 * Reset the local embedded database. Deliberately refuses to touch a real
 * Postgres — dropping tables from an environment variable is too easy to run
 * against the wrong host.
 *
 *   npm run db:reset          # deletes .data/pglite (only when DATABASE_URL is unset)
 *
 * For Postgres, reset explicitly:
 *   dropdb ... && createdb ... && npm run db:init && npm run seed
 */
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const url = process.env.DATABASE_URL;
if (url) {
  console.error("Refusing to reset: DATABASE_URL is set, so the app is not using embedded PGlite.");
  console.error("Reset that database explicitly with dropdb/createdb, then: npm run db:init && npm run seed");
  process.exit(1);
}

const dir = resolve(process.cwd(), ".data/pglite");
rmSync(dir, { recursive: true, force: true });
console.log(`removed ${dir}`);
console.log("Next: npm run seed");
