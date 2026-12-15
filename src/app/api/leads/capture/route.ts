import { NextRequest, NextResponse } from "next/server";
import { execute, one } from "@/lib/db/client";
import { getWorkspaceBySlug } from "@/lib/workspace";
import { id } from "@/lib/utils/ids";
import { rescoreWorkspace } from "@/lib/scoring/engine";
import { logAudit } from "@/lib/actions/audit";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const slug = String(form.get("slug") ?? "");
  const ws = await getWorkspaceBySlug(slug);
  if (!ws) return NextResponse.json({ error: "workspace not found" }, { status: 404 });

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  if (!name || !email) {
    return NextResponse.redirect(new URL(`/capture/${slug}?error=required`, req.url), 303);
  }
  const company = String(form.get("company") ?? "").trim() || null;
  const industry = String(form.get("industry") ?? "").trim() || null;
  const message = String(form.get("message") ?? "").trim();
  const profile = await one<{ size_bucket: string }>(
    "SELECT size_bucket FROM business_profiles WHERE workspace_id=$1",
    [ws.id],
  );

  const leadId = id("lead");
  await execute(
    `INSERT INTO leads (id, workspace_id, name, email, company, industry, size, country, source, stage, segment, notes, last_touch_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'India','content','new','Inbound',$8, now())`,
    [leadId, ws.id, name, email, company, industry, profile?.size_bucket ?? null, message || null],
  );
  await execute(
    "INSERT INTO lead_events (id, workspace_id, lead_id, kind, payload, occurred_at) VALUES ($1,$2,$3,'form',$4, now())",
    [id("ev"), ws.id, leadId, { source: "capture_page", message }],
  );
  await rescoreWorkspace(ws.id);
  await logAudit({ workspaceId: ws.id, actor: "system", action: "lead.captured", target: leadId, meta: { email } });

  return NextResponse.redirect(new URL(`/capture/${slug}?ok=1`, req.url), 303);
}
