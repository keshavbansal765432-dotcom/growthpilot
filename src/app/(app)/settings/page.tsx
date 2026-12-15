import Link from "next/link";
import { KeyRound, Lock, Plug, SlidersHorizontal, UserRound } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { one } from "@/lib/db/client";
import { getPublishingSettings } from "@/lib/publishing/policy";
import { listConnectionViews } from "@/lib/publishing/creds";
import { encryptionMode } from "@/lib/crypto/secret-box";
import { DEFAULT_WEIGHTS } from "@/lib/scoring/constants";
import type { BusinessProfile } from "@/lib/db/types";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/common/ui";
import { ProfileForm, PublishingForm, ScoringForm } from "@/components/settings/settings-client";
import { CredentialsPanel } from "@/components/connections/credentials-panel";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireWorkspace();
  const settings = await getPublishingSettings(ctx.workspaceId);
  const raw = await one<{ weights: Record<string, number> }>("SELECT weights FROM settings WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]);
  const profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]);
  const weights = { ...DEFAULT_WEIGHTS, ...(raw?.weights ?? {}) };
  const conns = await listConnectionViews(ctx.workspaceId);
  const encMode = encryptionMode();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace settings"
        title="Controls & guardrails"
        description="Add your own channel credentials, set publishing policy, inspect scoring weights, and manage your business profile."
        actions={
          <Link href="/connections" className="btn-ghost btn-sm">
            <Plug size={14} /> Connections
          </Link>
        }
      />

      <Card className="p-5">
        <SectionTitle
          action={
            <Badge tone={encMode === "managed" ? "mint" : encMode === "dev-fallback" ? "amber" : "coral"}>
              <Lock size={9} /> {encMode === "managed" ? "encrypted · managed key" : encMode === "dev-fallback" ? "encrypted · dev key" : "no encryption key"}
            </Badge>
          }
        >
          <span className="flex items-center gap-2">
            <KeyRound size={14} className="text-brand-300" /> Channel credentials
          </span>
        </SectionTitle>
        <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
          Add Gmail, Bluesky, and LinkedIn keys here — per account, no server-wide .env needed. Secrets are encrypted
          with AES-256-GCM before they are saved, so database access alone cannot read them.
        </p>
        <CredentialsPanel conns={conns} compact />
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle
            action={<Badge tone="mint">auto by default</Badge>}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={14} className="text-brand-300" /> Publishing policy
            </span>
          </SectionTitle>
          <p className="mb-3 text-[11px] text-slate-500">
            Your toggle lives here: each channel can auto-publish, require approval, or stay off.
          </p>
          <PublishingForm initial={settings.publishing} />
        </Card>

        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <UserRound size={14} className="text-brand-300" /> Business profile
            </span>
          </SectionTitle>
          <p className="mb-3 text-[11px] text-slate-500">
            The root of brand voice, ICP, diagnostics, and plan priorities.
          </p>
          {profile && (
            <ProfileForm
              name={profile.name}
              what={profile.what_they_do ?? ""}
              industry={profile.industry ?? ""}
              size={profile.size_bucket ?? ""}
              goal={profile.goal ?? ""}
            />
          )}
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle action={<Badge tone="brand">explainable</Badge>}>
          Scoring model
        </SectionTitle>
        <p className="mb-3 text-[11px] text-slate-500">
          These are the real numbers behind every lead score. Change them and all leads re-score — nothing is hidden.
        </p>
        <ScoringForm
          initial={weights}
          avgDealRupees={Math.round(settings.avg_deal_paise / 100)}
          undoWindowMin={settings.undo_window_min}
          quiet={settings.quiet_hours}
        />
      </Card>

      <Card className="p-5">
        <SectionTitle>Model card</SectionTitle>
        <p className="text-[11px] text-slate-500">
          The full documentation of the scoring model, negatives, and confidence rules lives on the{" "}
          <Link href="/model-card" className="text-brand-300 hover:underline">
            model card
          </Link>
          .
        </p>
      </Card>

      <Card className="p-5">
        <SectionTitle action={<Badge tone="slate">offline-safe</Badge>}>Demo data</SectionTitle>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[11px] leading-relaxed text-slate-500">
            Re-seed this workspace to a clean, realistic pipeline, re-score every lead, re-run diagnostics,
            and regenerate plan v1. Use it if a live demo drifts, or to start the report → revise loop fresh.
          </p>
          <form action="/api/replay" method="post">
            <button className="btn-ghost btn-sm">Reset demo data</button>
          </form>
        </div>
      </Card>
    </div>
  );
}
