"use server";

import { revalidatePath } from "next/cache";
import { one, query } from "@/lib/db/client";
import { requireWorkspace } from "@/lib/auth/require";
import { sendEmail } from "@/lib/publishing/gmail";
import { id } from "@/lib/utils/ids";
import { logAudit } from "@/lib/actions/audit";

export async function sendDraftAction(messageId: string) {
  const ctx = await requireWorkspace();
  const msg = await one<{
    id: string;
    lead_id: string | null;
    subject: string | null;
    body: string | null;
  }>("SELECT id, lead_id, subject, body FROM messages WHERE id=$1 AND workspace_id=$2", [
    messageId,
    ctx.workspaceId,
  ]);
  if (!msg) return { ok: false, message: "Message not found" };
  const lead = msg.lead_id
    ? await one<{ email: string }>("SELECT email FROM leads WHERE id=$1", [msg.lead_id])
    : null;
  if (!lead) return { ok: false, message: "No recipient on this draft" };

  const res = await sendEmail({
    workspaceId: ctx.workspaceId,
    to: lead.email,
    subject: msg.subject ?? "(no subject)",
    body: msg.body ?? "",
  });
  if (!res.ok) return { ok: false, message: res.error ?? "Send failed" };

  await query("UPDATE messages SET status='sent', provider_id=$2, sent_at=now() WHERE id=$1", [
    msg.id,
    res.providerId ?? null,
  ]);
  if (msg.lead_id) {
    await query(
      "INSERT INTO lead_events (id, workspace_id, lead_id, kind, payload, occurred_at) VALUES ($1,$2,$3,'email_sent',$4, now())",
      [id("ev"), ctx.workspaceId, msg.lead_id, { subject: msg.subject, action: "outbox_send" }],
    );
    await query("UPDATE leads SET last_touch_at=now(), stage = CASE WHEN stage='new' THEN 'contacted' ELSE stage END WHERE id=$1", [
      msg.lead_id,
    ]);
  }
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "message.sent_from_outbox", target: msg.id });
  revalidatePath("/inbox");
  return { ok: true, message: "Sent" };
}

export async function discardDraftAction(messageId: string) {
  const ctx = await requireWorkspace();
  await query("UPDATE messages SET status='discarded' WHERE id=$1 AND workspace_id=$2", [messageId, ctx.workspaceId]);
  revalidatePath("/inbox");
  return { ok: true };
}
