import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, Globe2, Mail, Target, Users } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { getExplanation } from "@/lib/scoring/engine";
import { one, query } from "@/lib/db/client";
import type { BusinessProfile, LeadEvent } from "@/lib/db/types";
import { MODEL_VERSION } from "@/lib/scoring/constants";
import { ago, initials } from "@/lib/utils/format";
import { fmtDateTime } from "@/lib/utils/dates";
import { Badge, Card, KeyValue, PageHeader } from "@/components/common/ui";
import { ScoreInspector } from "@/components/score/score-inspector";
import { FollowUpButtons } from "@/components/leads/send-button";

export const dynamic = "force-dynamic";

const EVENT_META: Record<string, { label: string; tone: string }> = {
  page_view: { label: "Page view", tone: "slate" },
  email_sent: { label: "Email sent", tone: "brand" },
  email_open: { label: "Email opened", tone: "amber" },
  email_click: { label: "Link clicked", tone: "violet" },
  reply: { label: "Replied", tone: "mint" },
  meeting: { label: "Meeting", tone: "mint" },
  form: { label: "Form submit", tone: "brand" },
  note: { label: "Note", tone: "slate" },
};

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireWorkspace();
  const { id } = await params;
  const data = await getExplanation(id, ctx.workspaceId);
  if (!data) notFound();
  const { lead, events, profile, computed } = data;

  const messages = await query<{
    id: string;
    subject: string | null;
    body: string | null;
    status: string;
    created_at: string;
  }>("SELECT id, subject, body, status, created_at FROM messages WHERE lead_id=$1 ORDER BY created_at DESC LIMIT 5", [
    lead.id,
  ]);

  const scoreRow = await one<{ computed_at: string }>("SELECT computed_at FROM lead_scores WHERE lead_id=$1", [
    lead.id,
  ]);

  return (
    <div className="space-y-5">
      <Link href="/leads" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
        <ArrowLeft size={14} /> Back to leads
      </Link>

      <PageHeader
        eyebrow="Lead detail"
        title={
          <span className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-brand-500/30 to-mint-500/20 text-xs font-semibold text-white ring-1 ring-white/10">
              {initials(lead.name)}
            </span>
            {lead.name}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Building2 size={12} /> {lead.company ?? "—"}
            </span>
            <span className="flex items-center gap-1.5">
              <Mail size={12} /> {lead.email}
            </span>
            <span className="flex items-center gap-1.5">
              <Globe2 size={12} /> {lead.country ?? "—"}
            </span>
            <span className="capitalize">stage: {lead.stage}</span>
            <Badge tone={lead.source === "outbound" ? "slate" : "brand"}>{lead.source ?? "unknown"}</Badge>
            {lead.unsubscribed && <Badge tone="coral">unsubscribed</Badge>}
            {lead.bounced && <Badge tone="coral">bounced</Badge>}
          </span>
        }
        actions={<FollowUpButtons leadId={lead.id} />}
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-white/[0.07] px-5 py-4">
            <div className="flex items-center gap-2">
              <Target size={15} className="text-brand-300" />
              <h2 className="text-sm font-semibold text-white">Score inspector</h2>
              <span className="ml-auto text-[10px] text-slate-500">
                computed {scoreRow?.computed_at ? ago(scoreRow.computed_at) : "just now"}
              </span>
            </div>
          </div>
          <div className="p-5">
            <ScoreInspector
              score={computed.score}
              confidence={computed.confidence}
              modelVersion={MODEL_VERSION}
              factors={computed.factors}
              explanation={computed.explanation}
            />
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="border-b border-white/[0.07] px-4 py-3">
              <h2 className="text-sm font-semibold text-white">Profile</h2>
            </div>
            <div className="px-4 py-2">
              <KeyValue label="Industry" value={lead.industry ?? "—"} />
              <KeyValue label="Company size" value={lead.size ?? "—"} />
              <KeyValue label="Segment" value={lead.segment ?? "—"} />
              <KeyValue label="Last touch" value={ago(lead.last_touch_at)} />
              <KeyValue label="Created" value={fmtDateTime(lead.created_at)} />
              <KeyValue label="Events tracked" value={computed.features.counts.events} />
            </div>
          </Card>

          <Card>
            <div className="border-b border-white/[0.07] px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users size={14} className="text-slate-400" /> Outbox
              </h2>
            </div>
            <div className="divide-y divide-white/5">
              {messages.map((m) => (
                <div key={m.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-200">{m.subject ?? "(no subject)"}</p>
                    <Badge tone={m.status === "sent" ? "mint" : m.status === "failed" ? "coral" : "slate"}>
                      {m.status}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{m.body}</p>
                </div>
              ))}
              {messages.length === 0 && (
                <p className="px-4 py-3 text-xs text-slate-500">No messages yet. Send the first follow-up.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <div className="border-b border-white/[0.07] px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <CalendarDays size={15} className="text-slate-400" /> Timeline
            <span className="text-[10px] font-normal text-slate-500">
              every event that fed the score
            </span>
          </h2>
        </div>
        <div className="p-5">
          <ol className="relative space-y-4 border-l border-white/10 pl-5">
            {events.map((e: LeadEvent) => {
              const meta = EVENT_META[e.kind] ?? { label: e.kind, tone: "slate" };
              return (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-brand-400 ring-4 ring-ink-950" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={meta.tone as any}>{meta.label}</Badge>
                    <span className="text-[11px] text-slate-500">{fmtDateTime(e.occurred_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {e.kind === "page_view"
                      ? `Viewed ${e.payload?.path ?? "/"}`
                      : e.kind === "reply"
                        ? `“${e.payload?.excerpt ?? "Replied"}”`
                        : e.kind === "email_sent"
                          ? `Subject: ${e.payload?.subject ?? "—"}`
                          : e.kind === "meeting"
                            ? `Outcome: ${e.payload?.outcome ?? "booked"}`
                            : e.payload?.text ?? e.payload?.url ?? ""}
                  </p>
                </li>
              );
            })}
          </ol>
          {events.length === 0 && <p className="text-xs text-slate-500">No events yet.</p>}
        </div>
      </Card>
    </div>
  );
}
