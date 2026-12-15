/**
 * Scheduler worker. Calls the app's cron endpoint so only one process
 * ever opens the embedded PGlite database.
 *
 * Run alongside `npm run dev`:  npm run worker
 */
const base = process.env.APP_URL ?? "http://localhost:3000";
const secret = process.env.CRON_SECRET;

async function tick() {
  try {
    const res = await fetch(`${base}/api/cron/tick`, {
      method: "POST",
      headers: secret ? { "x-cron-secret": secret } : {},
    });
    const json: any = await res.json();
    if (json?.processed > 0) {
      console.log(`[worker] published ${json.processed} due post(s)`);
    }
  } catch (e) {
    console.error("[worker] tick failed", e);
  }
}

console.log(`[worker] scheduler started → ${base}/api/cron/tick every 60s`);
setInterval(tick, 60_000);
tick();
