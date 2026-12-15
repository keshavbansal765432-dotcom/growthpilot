import Link from "next/link";
import { ArrowUpRight, PenLine, Sparkles } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { listBriefs, getVoice } from "@/lib/content/service";
import { ago, titleCase } from "@/lib/utils/format";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { NewBriefForm } from "@/components/content/content-client";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const ctx = await requireWorkspace();
  const briefs = await listBriefs(ctx.workspaceId);
  const voice = await getVoice(ctx.workspaceId);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketing autopilot"
        title="Content Studio"
        description="One brief → six channel-native assets on your brand voice. Then schedule or publish for real."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {briefs.map((b) => (
            <Link key={b.id} href={`/content/${b.id}`} className="block">
              <Card className="card-pad card-hover">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="brand">{titleCase(b.angle ?? "brief")}</Badge>
                      <Badge tone="slate">{b.source}</Badge>
                      <span className="text-[10px] text-slate-500">{ago(b.created_at)}</span>
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm text-slate-200">{b.goal}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{b.asset_count} assets generated</p>
                  </div>
                  <ArrowUpRight size={16} className="shrink-0 text-slate-500" />
                </div>
              </Card>
            </Link>
          ))}
          {briefs.length === 0 && (
            <Card>
              <EmptyState
                icon={<PenLine size={22} />}
                title="No content yet"
                description="Create a brief on the right. The first generation takes a few seconds."
              />
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={15} className="text-brand-300" />
              <h2 className="text-sm font-semibold text-white">New brief</h2>
            </div>
            <NewBriefForm />
          </Card>

          <Card className="p-4">
            <p className="mono">Brand voice</p>
            <p className="mt-1 text-sm text-slate-200">{voice.tone}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {voice.vocabulary.slice(0, 5).map((v) => (
                <span key={v} className="pill border-white/10 bg-white/[0.04] text-slate-400">
                  {v}
                </span>
              ))}
            </div>
            <div className="mt-3 space-y-1 text-[11px] text-slate-500">
              {voice.do.slice(0, 2).map((d) => (
                <p key={d}>✓ {d}</p>
              ))}
              {voice.dont.slice(0, 2).map((d) => (
                <p key={d}>✕ {d}</p>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
