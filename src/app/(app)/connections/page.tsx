import Link from "next/link";
import { KeyRound, Lock, Plug, ShieldCheck } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { listConnectionViews } from "@/lib/publishing/creds";
import { encryptionMode } from "@/lib/crypto/secret-box";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/common/ui";
import { CredentialsPanel } from "@/components/connections/credentials-panel";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage() {
  const ctx = await requireWorkspace();
  const conns = await listConnectionViews(ctx.workspaceId);
  const mode = encryptionMode();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Integrations"
        title="Connections"
        description="Each account connects its own channels here. Your keys are encrypted before they are stored — a database dump alone cannot read them."
        actions={
          <Link href="/settings" className="btn-ghost btn-sm">
            Publishing policy
          </Link>
        }
      />

      <Card className="flex flex-wrap items-center gap-3 border-mint-400/20 bg-mint-400/[0.04] p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-400/15 text-mint-400">
          <Lock size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-200">Credentials are encrypted at rest (AES-256-GCM, per workspace).</p>
          <p className="text-[11px] text-slate-500">
            The master key lives in the host environment, never in the database. Ciphertext is bound to your workspace
            and the provider — it cannot be moved or reused.
          </p>
        </div>
        <Badge tone={mode === "managed" ? "mint" : mode === "dev-fallback" ? "amber" : "coral"}>
          {mode === "managed" ? "managed key" : mode === "dev-fallback" ? "dev key (set CREDENTIALS_ENCRYPTION_KEY)" : "no key"}
        </Badge>
      </Card>

      <CredentialsPanel conns={conns} />

      <Card className="p-5">
        <SectionTitle>
          <span className="flex items-center gap-2">
            <KeyRound size={14} className="text-brand-300" /> How keys are handled
          </span>
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["You add it, not the host", "Gmail, Bluesky, and LinkedIn credentials are entered per account in Settings — never shared through .env."],
            ["Encrypted before storage", "AES-256-GCM with a per-workspace key derived via HKDF from a host-only master key."],
            ["Useless if leaked", "A stolen database row contains ciphertext, a random IV, and an auth tag — no readable secret."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="flex items-center gap-1.5 text-xs text-slate-200">
                <ShieldCheck size={12} className="text-mint-400" /> {t}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
          The running server must decrypt a key at send time to call the provider — that is inherent to server-side
          publishing. What we guarantee is that <span className="text-slate-300">data at rest is useless without the
          host master key</span>. For higher assurance, wrap the master key in a KMS.
        </p>
      </Card>

      <Card className="p-5">
        <SectionTitle>Why these three are real</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Bluesky", "App password + AT Protocol. Posting works with no approval process."],
            ["Gmail", "SMTP with an app password. Real delivery, real inbox."],
            ["LinkedIn", "Share on LinkedIn is self-serve. A member token needs no review."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="flex items-center gap-1.5 text-xs text-slate-200">
                <Plug size={12} className="text-mint-400" /> {t}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{d}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
