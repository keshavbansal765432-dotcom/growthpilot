import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { getBriefWithAssets } from "@/lib/content/service";
import { fmtDateTime } from "@/lib/utils/dates";
import { Badge, Card, PageHeader } from "@/components/common/ui";
import { AssetTabs } from "@/components/content/content-client";

export const dynamic = "force-dynamic";

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireWorkspace();
  const { id } = await params;
  const data = await getBriefWithAssets(id);
  if (!data.brief || data.brief.workspace_id !== ctx.workspaceId) notFound();

  return (
    <div className="space-y-5">
      <Link href="/content" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
        <ArrowLeft size={14} /> Back to Content Studio
      </Link>
      <PageHeader
        eyebrow="Content brief"
        title={data.brief.angle ?? "Untitled brief"}
        description={
          <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <Badge tone="brand">
              <Sparkles size={10} /> {data.brief.goal}
            </Badge>
            <span>{data.assets.length} assets</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-500">{fmtDateTime(data.brief.created_at)}</span>
          </span>
        }
      />
      <AssetTabs briefId={data.brief.id} assets={data.assets} />
    </div>
  );
}
