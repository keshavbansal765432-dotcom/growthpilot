import Link from "next/link";
import { Activity, CheckCircle2, RotateCcw, XCircle, Zap } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { query } from "@/lib/db/client";
import { ago } from "@/lib/utils/format";
import { fmtDateTime } from "@/lib/utils/dates";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const ctx = await requireWorkspace();
  const logs = await query<{
    id: string;
    actor: string;
    action: string;
    target: string | null;
    meta: any;
    created_at: string;
  }>("SELECT * FROM audit_logs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 80", [ctx.workspaceId]);

  const runs = await query<{
    id: string;
    kind: string;
    status: string;
    output: any;
    undoable: boolean;
    undone_at: string | null;
    created_at: string;
  }>("SELECT * FROM action_runs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 30", [ctx.workspaceId]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Trust & audit"
        title="Activity"
        description="Every AI action is logged with what it did and why. Published posts can be undone from the calendar."
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-white/[0.07] px-5 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Zap size={15} className="text-brand-300" /> Action runs
            </h2>
          </div>
          <div className="divide-y divide-white/5">
            {runs.map((r) => (
              <div key={r.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={r.status === "success" ? "mint" : r.status === "failed" ? "coral" : "amber"}>
                    {r.status === "success" ? <CheckCircle2 size={10} /> : r.status === "failed" ? <XCircle size={10} /> : null}
                    {r.status}
                  </Badge>
                  <span className="text-xs text-slate-300">{r.kind}</span>
                  <span className="ml-auto text-[10px] text-slate-500">{ago(r.created_at)}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{r.output?.summary ?? "—"}</p>
              </div>
            ))}
            {runs.length === 0 && <EmptyState icon={<Activity size={22} />} title="No runs yet" />}
          </div>
        </Card>

        <Card>
          <div className="border-b border-white/[0.07] px-5 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <RotateCcw size={15} className="text-slate-400" /> Audit log
            </h2>
          </div>
          <div className="max-h-[560px] divide-y divide-white/5 overflow-auto">
            {logs.map((l) => (
              <div key={l.id} className="px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300">{l.action.replace(/[._]/g, " ")}</span>
                  <Badge tone={l.actor === "user" ? "brand" : "mint"}>{l.actor}</Badge>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="truncate">{l.target ?? ""}</span>
                  <span>{fmtDateTime(l.created_at)}</span>
                </div>
              </div>
            ))}
            {logs.length === 0 && <EmptyState icon={<Activity size={22} />} title="Nothing logged yet" />}
          </div>
          <div className="border-t border-white/[0.07] p-3 text-[10px] text-slate-500">
            Undo a mistake from{" "}
            <Link href="/calendar" className="text-brand-300 hover:underline">
              Calendar → Undo
            </Link>
            .
          </div>
        </Card>
      </div>
    </div>
  );
}
