import { one, query } from "../src/lib/db/client";
import { publishScheduledPost } from "../src/lib/publishing/dispatcher";

async function main() {
  const ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (!ws) throw new Error("no workspace");
  const posts = await query<{ id: string; channel: string; status: string }>(
    "SELECT id, channel, status FROM scheduled_posts WHERE workspace_id=$1 AND status='queued' ORDER BY scheduled_for ASC",
    [ws.id],
  );
  console.log(`queued posts: ${posts.length}`);
  for (const p of posts) {
    console.log(`\n>> ${p.channel} ${p.id} (policy path, no creds)`);
    const first = await publishScheduledPost(ws.id, p.id, { actor: "user" });
    console.log(`   normal: ${first.status}${first.error ? " — " + first.error : ""}`);
    if (first.status === "awaiting_approval") {
      const forced = await publishScheduledPost(ws.id, p.id, { actor: "user", force: true });
      console.log(`   forced: ${forced.status}${forced.error ? " — " + forced.error : ""}`);
    }
  }
  const after = await query<{ channel: string; status: string; error: string | null }>(
    "SELECT channel, status, error FROM scheduled_posts WHERE workspace_id=$1 AND status IN ('queued','awaiting_approval','failed','published') ORDER BY updated_at DESC LIMIT 6",
    [ws.id],
  );
  console.log("\nfinal states:");
  for (const r of after) console.log(`  ${r.channel}: ${r.status}${r.error ? " — " + r.error.slice(0, 70) : ""}`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
