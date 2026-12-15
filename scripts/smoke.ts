import { query, one } from "../src/lib/db/client";

async function main() {
  const tables = await query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name",
  );
  console.log(`tables: ${tables.length}`);
  const ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (ws) {
    const counts = await one<Record<string, string>>(
      `SELECT (SELECT count(*) FROM leads WHERE workspace_id=$1)::text AS leads,
              (SELECT count(*) FROM lead_events WHERE workspace_id=$1)::text AS events,
              (SELECT count(*) FROM lead_scores WHERE workspace_id=$1)::text AS scores,
              (SELECT count(*) FROM diagnostics WHERE workspace_id=$1)::text AS diagnostics,
              (SELECT count(*) FROM growth_plans WHERE workspace_id=$1)::text AS plans`,
      [ws.id],
    );
    console.log("workspace data:", counts);
  } else {
    console.log("no workspace yet — complete onboarding in the app");
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
