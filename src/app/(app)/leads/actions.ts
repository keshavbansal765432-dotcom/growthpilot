"use server";

import { revalidatePath } from "next/cache";
import { one, query } from "@/lib/db/client";
import type { BusinessProfile, Lead } from "@/lib/db/types";
import { draftFollowUp } from "@/lib/ai/message";
import { sendEmail } from "@/lib/publishing/gmail";
import { id } from "@/lib/utils/ids";
import { logAudit } from "@/lib/actions/audit";
import { requireWorkspace } from "@/lib/auth/require";
import { rescoreWorkspace } from "@/lib/scoring/engine";

export async function sendFollowUpAction(leadId: string) {
  const ctx = await requireWorkspace();
  const lead = await one<Lead>("SELECT * FROM leads WHERE id=$1 AND workspace_id=$2", [leadId, ctx.workspaceId]);
  if (!lead) return { ok: false, message: "Lead not found" };
  if (lead.unsubscribed) return { ok: false, message: "Lead is unsubscribed — suppressed." };

  const profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]);
  const msg = draftFollowUp(lead, profile, 1);
  const res = await sendEmail({ workspaceId: ctx.workspaceId, to: lead.email, subject: msg.subject, body: msg.body });

  if (!res.ok) {
    await query(
      "INSERT INTO messages (id, workspace_id, lead_id, direction, channel, subject, body, status) VALUES ($1,$2,$3,'outbound','email',$4,$5,'draft')",
      [id("msg"), ctx.workspaceId, lead.id, msg.subject, msg.body],
    );
    revalidatePath("/inbox");
    return { ok: false, message: res.error ?? "Could not send — saved as draft instead." };
  }

  await query(
    `INSERT INTO messages (id, workspace_id, lead_id, direction, channel, subject, body, status, provider_id, sent_at)
     VALUES ($1,$2,$3,'outbound','email',$4,$5,'sent',$6, now())`,
    [id("msg"), ctx.workspaceId, lead.id, msg.subject, msg.body, res.providerId ?? null],
  );
  await query(
    "INSERT INTO lead_events (id, workspace_id, lead_id, kind, payload, occurred_at) VALUES ($1,$2,$3,'email_sent',$4, now())",
    [id("ev"), ctx.workspaceId, lead.id, { subject: msg.subject, action: "manual_send" }],
  );
  await query(
    "UPDATE leads SET stage = CASE WHEN stage='new' THEN 'contacted' ELSE stage END, last_touch_at=now() WHERE id=$1",
    [lead.id],
  );
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "message.sent", target: lead.id, meta: { subject: msg.subject } });
  await rescoreWorkspace(ctx.workspaceId);
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/inbox");
  return { ok: true, message: `Sent to ${lead.email}` };
}

export async function draftFollowUpAction(leadId: string) {
  const ctx = await requireWorkspace();
  const lead = await one<Lead>("SELECT * FROM leads WHERE id=$1 AND workspace_id=$2", [leadId, ctx.workspaceId]);
  if (!lead) return { ok: false, message: "Lead not found" };
  const profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]);
  const msg = draftFollowUp(lead, profile, 1);
  await query(
    "INSERT INTO messages (id, workspace_id, lead_id, direction, channel, subject, body, status) VALUES ($1,$2,$3,'outbound','email',$4,$5,'draft')",
    [id("msg"), ctx.workspaceId, lead.id, msg.subject, msg.body],
  );
  revalidatePath("/inbox");
  return { ok: true, message: "Draft saved in the outbox." };
}
