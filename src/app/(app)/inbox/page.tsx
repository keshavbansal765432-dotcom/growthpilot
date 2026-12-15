import Link from "next/link";
import { Inbox, Mail } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { inboxMessages } from "@/lib/queries";
import { ago } from "@/lib/utils/format";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { InboxActions } from "@/components/inbox/inbox-client";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const ctx = await requireWorkspace();
  const messages = await inboxMessages(ctx.workspaceId);
  const drafts = messages.filter((m) => m.status === "draft" || m.status === "failed").length;
  const sent = messages.filter((m) => m.status === "sent").length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Follow-ups & outbox"
        title="Inbox"
        description={`${drafts} drafts waiting · ${sent} sent. Real delivery happens through Gmail when connected.`}
      />

      <Card>
        <div className="divide-y divide-white/5">
          {messages.map((m) => (
            <div key={m.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-slate-400">
                <Mail size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-200">{m.lead_name ?? "Unknown lead"}</span>
                  {m.lead_id && (
                    <Link href={`/leads/${m.lead_id}`} className="text-[10px] text-brand-300 hover:underline">
                      open lead
                    </Link>
                  )}
                  <Badge tone={m.status === "sent" ? "mint" : m.status === "failed" ? "coral" : "slate"}>
                    {m.status}
                  </Badge>
                  <span className="text-[10px] text-slate-500">{ago(m.created_at)}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-300">{m.subject ?? "(no subject)"}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{m.body}</p>
              </div>
              <InboxActions messageId={m.id} status={m.status} />
            </div>
          ))}
          {messages.length === 0 && (
            <EmptyState
              icon={<Inbox size={22} />}
              title="Outbox is empty"
              description="Run a follow-up step from the growth plan, or draft from any lead page."
            />
          )}
        </div>
      </Card>
    </div>
  );
}
