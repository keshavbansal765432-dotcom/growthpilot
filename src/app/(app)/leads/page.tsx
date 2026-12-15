import Link from "next/link";
import { Search, Users } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { leadsWithScores } from "@/lib/queries";
import { ago, initials } from "@/lib/utils/format";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { cn } from "@/lib/utils/cn";

export const dynamic = "force-dynamic";

const STAGES = ["all", "new", "contacted", "replied", "qualified", "demo", "won"];

function stageTone(stage: string) {
  if (stage === "won") return "mint";
  if (stage === "demo" || stage === "qualified") return "brand";
  if (stage === "replied") return "violet";
  if (stage === "contacted") return "amber";
  return "slate";
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; q?: string }>;
}) {
  const ctx = await requireWorkspace();
  const sp = await searchParams;
  const leads = await leadsWithScores(ctx.workspaceId, { stage: sp.stage ?? "all", q: sp.q });
  const hot = leads.filter((l) => (l.score ?? 0) > 70).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Lead management"
        title="Leads & pipeline"
        description={`${leads.length} leads · ${hot} scoring above 70. Every score is explainable — open a lead to see the waterfall.`}
        actions={
          <Link href="/capture/" className="btn-ghost btn-sm">
            <Users size={14} /> Capture page
          </Link>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STAGES.map((s) => (
            <Link
              key={s}
              href={`/leads?stage=${s}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs capitalize transition",
                (sp.stage ?? "all") === s
                  ? "bg-brand-600/20 text-brand-200 ring-1 ring-inset ring-brand-500/30"
                  : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
              )}
            >
              {s}
            </Link>
          ))}
        </div>
        <form action="/leads" className="relative">
          {sp.stage && <input type="hidden" name="stage" value={sp.stage} />}
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            name="q"
            defaultValue={sp.q}
            placeholder="Search name, company, email"
            className="input w-64 pl-8"
          />
        </form>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-white/[0.07] bg-white/[0.02]">
              <tr>
                <th className="th">Lead</th>
                <th className="th">Stage</th>
                <th className="th">Score</th>
                <th className="th">Confidence</th>
                <th className="th">Source</th>
                <th className="th">Last touch</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="table-row">
                  <td className="td">
                    <Link href={`/leads/${l.id}`} className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[10px] font-semibold text-slate-200">
                        {initials(l.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-slate-100">{l.name}</span>
                        <span className="block truncate text-[11px] text-slate-500">
                          {l.company ?? l.email}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="td">
                    <Badge tone={stageTone(l.stage) as any}>{l.stage}</Badge>
                  </td>
                  <td className="td">
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-block h-1.5 w-1.5 rounded-full",
                          (l.score ?? 0) >= 70 ? "bg-mint-400" : (l.score ?? 0) >= 45 ? "bg-amberish-400" : "bg-slate-500",
                        )}
                      />
                      <span className="font-mono text-sm">{l.score ?? "—"}</span>
                    </span>
                  </td>
                  <td className="td text-xs text-slate-400">{l.confidence ?? "—"}</td>
                  <td className="td text-xs capitalize text-slate-400">{l.source ?? "—"}</td>
                  <td className="td text-xs text-slate-500">{ago(l.last_touch_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {leads.length === 0 && (
          <EmptyState
            icon={<Users size={22} />}
            title="No leads match this filter"
            description="Try a different stage, or capture a new lead from the public form."
          />
        )}
      </Card>
    </div>
  );
}
