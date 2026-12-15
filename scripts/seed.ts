import { execute, one, query } from "../src/lib/db/client";
import { id } from "../src/lib/utils/ids";
import { seedWorkspace } from "../src/lib/seed/seed";
import type { BusinessProfile } from "../src/lib/db/types";

async function main() {
  let ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (!ws) {
    const userId = id("user");
    const wsId = id("ws");
    await execute("INSERT INTO users (id, email, name) VALUES ($1,$2,$3)", [userId, "demo@growthpilot.app", "Demo Founder"]);
    await execute("INSERT INTO workspaces (id, owner_user_id, name, slug) VALUES ($1,$2,$3,$4)", [
      wsId,
      userId,
      "Demo workspace",
      "demo",
    ]);
    ws = { id: wsId };
    console.log("created demo workspace");
  }
  let profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [ws.id]);
  if (!profile) {
    await execute(
      `INSERT INTO business_profiles (workspace_id, name, what_they_do, industry, size_bucket, products, goal, channels, competitor, icp, complete)
       VALUES ($1,'Kettle Coffee','We roast small-batch coffee and ship it to offices across India.','D2C / Ecommerce','11-50','["Single-origin beans","Office subscription"]'::jsonb,'Generate more qualified leads','["LinkedIn","Email"]'::jsonb,'Blue Tokai',$2,true)`,
      [ws.id, { industries: ["D2C / Ecommerce"], sizes: ["11-50"], geographies: ["India"], titles: ["Office manager", "Founder"] }],
    );
    profile = (await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [ws.id]))!;
  }
  const res = await seedWorkspace(ws.id, profile);
  const counts = await query<{ leads: string; plans: string }>(
    "SELECT (SELECT count(*) FROM leads WHERE workspace_id=$1)::text AS leads, (SELECT count(*) FROM growth_plans WHERE workspace_id=$1)::text AS plans",
    [ws.id],
  );
  console.log("seeded", res, counts[0]);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
