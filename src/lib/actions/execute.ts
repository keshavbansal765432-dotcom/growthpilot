import { execute, one, query } from "@/lib/db/client";
import type { BusinessProfile, GrowthPlan, Lead, PlanStep } from "@/lib/db/types";
import { id } from "@/lib/utils/ids";
import { draftFollowUp } from "@/lib/ai/message";
import { sendEmail } from "@/lib/publishing/gmail";
import { createBrief, generateAssetsForBrief, scheduleAsset } from "@/lib/content/service";
import { publishScheduledPost } from "@/lib/publishing/dispatcher";
import { logAudit, startRun, finishRun } from "./audit";

export interface ExecuteResult {
  ok: boolean;
  summary: string;
  links?: { label: string; href: string }[];
  runId: string;
}

async function leadsForSegment(workspaceId: string, segment: string): Promise<Lead[]> {
  if (segment === "untouched") {
    return query<Lead>(
      `SELECT l.* FROM leads l
       WHERE l.workspace_id = $1
         AND (SELECT count(*) FROM lead_events e WHERE e.lead_id=l.id AND e.kind='email_sent') = 1
         AND (SELECT count(*) FROM lead_events e WHERE e.lead_id=l.id AND e.kind='reply') = 0
         AND l.unsubscribed = false
       ORDER BY COALESCE(l.last_touch_at, l.created_at) ASC LIMIT 10`,
      [workspaceId],
    );
  }
  if (segment === "hot_stale") {
    return query<Lead>(
      `SELECT l.* FROM leads l JOIN lead_scores s ON s.lead_id=l.id
       WHERE l.workspace_id=$1 AND s.score>70
         AND COALESCE(l.last_touch_at,l.created_at) < now() - interval '7 days'
         AND l.stage NOT IN ('won','lost') AND l.unsubscribed=false
       ORDER BY s.score DESC LIMIT 8`,
      [workspaceId],
    );
  }
  if (segment === "top10") {
    return query<Lead>(
      `SELECT l.* FROM leads l JOIN lead_scores s ON s.lead_id=l.id
       WHERE l.workspace_id=$1 AND l.stage NOT IN ('won','lost') AND l.unsubscribed=false
       ORDER BY s.score DESC LIMIT 10`,
      [workspaceId],
    );
  }
  return query<Lead>(
    `SELECT l.* FROM leads l JOIN lead_scores s ON s.lead_id=l.id
     WHERE l.workspace_id=$1 AND l.stage NOT IN ('won','lost') AND l.unsubscribed=false
     ORDER BY s.score DESC LIMIT 5`,
    [workspaceId],
  );
}

async function runSendSequence(
  workspaceId: string,
  step: PlanStep,
): Promise<{ summary: string; links?: { label: string; href: string }[] }> {
  const leads = await leadsForSegment(workspaceId, String(step.action.payload.segment ?? "top"));
  if (leads.length === 0) {
    return { summary: "No matching leads right now — the segment is already clear." };
  }
  const profile = await one<BusinessProfile>(
    "SELECT * FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );

  let sent = 0;
  let drafted = 0;
  let lastError: string | undefined;

  for (const lead of leads.slice(0, 8)) {
    const msg = draftFollowUp(lead, profile, 1);
    const result = await sendEmail({
      workspaceId,
      to: lead.email,
      subject: msg.subject,
      body: msg.body,
    });
    const msgId = id("msg");
    if (result.ok) {
      sent++;
      await query(
        `INSERT INTO messages (id, workspace_id, lead_id, direction, channel, subject, body, status, provider_id, sent_at)
         VALUES ($1,$2,$3,'outbound','email',$4,$5,'sent',$6, now())`,
        [msgId, workspaceId, lead.id, msg.subject, msg.body, result.providerId ?? null],
      );
      await query(
        "INSERT INTO lead_events (id, workspace_id, lead_id, kind, payload, occurred_at) VALUES ($1,$2,$3,'email_sent',$4, now())",
        [id("ev"), workspaceId, lead.id, { subject: msg.subject, action: "plan_step" }],
      );
      await query(
        "UPDATE leads SET stage = CASE WHEN stage='new' THEN 'contacted' ELSE stage END, last_touch_at=now() WHERE id=$1",
        [lead.id],
      );
    } else {
      drafted++;
      lastError = result.error;
      await query(
        `INSERT INTO messages (id, workspace_id, lead_id, direction, channel, subject, body, status)
         VALUES ($1,$2,$3,'outbound','email',$4,$5,'draft')`,
        [msgId, workspaceId, lead.id, msg.subject, msg.body],
      );
    }
  }

  if (sent > 0) {
    return {
      summary: `Sent ${sent} real follow-up email${sent === 1 ? "" : "s"}${drafted ? ` · ${drafted} saved as drafts` : ""}.`,
      links: [{ label: "Open outbox", href: "/inbox" }],
    };
  }
  return {
    summary: `Gmail is not connected yet, so ${drafted} follow-up${drafted === 1 ? "" : "s"} were drafted and queued. ${lastError ?? ""}`.trim(),
    links: [
      { label: "Connect Gmail", href: "/connections" },
      { label: "Review drafts", href: "/inbox" },
    ],
  };
}

async function runGenerateContent(
  workspaceId: string,
  step: PlanStep,
): Promise<{ summary: string; links?: { label: string; href: string }[] }> {
  const brief = await createBrief({
    workspaceId,
    source: "plan_step",
    refId: step.id,
    goal: "create a qualified pipeline",
    angle: String(step.action.payload.angle ?? step.title),
  });
  const assets = await generateAssetsForBrief(workspaceId, brief.id);
  return {
    summary: `Generated ${assets.length} channel-native assets for “${brief.angle}”.`,
    links: [{ label: "Open in Content Studio", href: `/content/${brief.id}` }],
  };
}

async function runPublishContent(
  workspaceId: string,
  step: PlanStep,
): Promise<{ summary: string; links?: { label: string; href: string }[] }> {
  const brief = await createBrief({
    workspaceId,
    source: "plan_step",
    refId: step.id,
    goal: "publish proof-based content",
    angle: String(step.action.payload.angle ?? "proof-led follow-up"),
  });
  const assets = await generateAssetsForBrief(workspaceId, brief.id);
  const wanted = ["bluesky", "linkedin"];
  const out: string[] = [];
  for (const channel of wanted) {
    const asset = assets.find((a) => a.channel === channel);
    if (!asset) continue;
    const postId = await scheduleAsset({ workspaceId, assetId: asset.id, when: new Date() });
    const res = await publishScheduledPost(workspaceId, postId, { actor: "agent" });
    out.push(`${channel}: ${res.status}${res.url ? ` (${res.url})` : ""}`);
  }
  return {
    summary: `Generated ${assets.length} assets and queued ${wanted.join(" + ")}. ${out.join(" · ")}`,
    links: [
      { label: "Open calendar", href: "/calendar" },
      { label: "Open content", href: `/content/${brief.id}` },
    ],
  };
}

export async function executePlanStep(
  workspaceId: string,
  plan: GrowthPlan,
  stepId: string,
): Promise<ExecuteResult> {
  const step = (plan.steps ?? []).find((s) => s.id === stepId);
  if (!step) throw new Error("Step not found in the active plan");

  const runId = await startRun({ workspaceId, kind: `plan.${step.action.type}`, input: { stepId, planVersion: plan.version } });

  let outcome: { summary: string; links?: { label: string; href: string }[] };
  try {
    if (step.action.type === "send_sequence") {
      outcome = await runSendSequence(workspaceId, step);
    } else if (step.action.type === "generate_content") {
      outcome = await runGenerateContent(workspaceId, step);
    } else if (step.action.type === "publish_content") {
      outcome = await runPublishContent(workspaceId, step);
    } else if (step.action.type === "capture_leads") {
      const ws = await one<{ slug: string }>("SELECT slug FROM workspaces WHERE id=$1", [workspaceId]);
      outcome = {
        summary: "Added a capture path: share the public lead form and tag those leads as content-sourced.",
        links: [
          { label: "Open capture page", href: `/capture/${ws?.slug ?? "demo"}` },
          { label: "Leads", href: "/leads" },
        ],
      };
    } else {
      outcome = { summary: "Marked as reviewed. No automated action for this step yet." };
    }

    await finishRun(runId, "success", { summary: outcome.summary, links: outcome.links });
    await logAudit({
      workspaceId,
      actor: "agent",
      action: `plan.run.${step.action.type}`,
      target: stepId,
      meta: { summary: outcome.summary, planVersion: plan.version },
    });
    // If the step was content-related, refresh diagnostics so the plan loop stays truthful.
    if (step.action.type !== "manual") {
      try {
        const { runDiagnostics } = await import("@/lib/diagnostics/run");
        await runDiagnostics(workspaceId);
      } catch (e) {
        console.error("post-action diagnostics failed", e);
      }
    }
    return { ok: true, runId, ...outcome };
  } catch (e: any) {
    const summary = String(e?.message ?? e).slice(0, 300);
    await finishRun(runId, "failed", { summary });
    await logAudit({ workspaceId, actor: "agent", action: "plan.run.failed", target: stepId, meta: { summary } });
    return { ok: false, runId, summary };
  }
}
