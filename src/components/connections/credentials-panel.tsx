import { CheckCircle2, Lock, ShieldAlert, XCircle } from "lucide-react";
import { Badge, Card } from "@/components/common/ui";
import type { ConnectionView } from "@/lib/publishing/creds";
import {
  BlueskyConnect,
  DisconnectButton,
  GmailConnect,
  LinkedInConnect,
} from "@/components/connections/connection-forms";

const PROVIDERS: { key: string; label: string; desc: string }[] = [
  {
    key: "bluesky",
    label: "Bluesky",
    desc: "Public posting via an app password (AT Protocol). No app review needed.",
  },
  {
    key: "gmail",
    label: "Gmail",
    desc: "Real email delivery via a Gmail app password. Sends land in real inboxes.",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    desc: "Post as yourself with a w_member_social access token. Self-serve, no review for your own account.",
  },
  {
    key: "instagram",
    label: "Instagram",
    desc: "Honest status: publishing requires Meta app review and a Business account.",
  },
];

export function CredentialsPanel({ conns, compact = false }: { conns: ConnectionView[]; compact?: boolean }) {
  const byProvider = new Map(conns.map((c) => [c.provider, c]));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {PROVIDERS.map((p) => {
        const conn = byProvider.get(p.key);
        const connected = conn?.status === "connected" && conn.has_secret;
        return (
          <Card key={p.key} className={compact ? "p-4" : "p-5"}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">{p.label}</h3>
                  {connected ? (
                    <Badge tone="mint">
                      <CheckCircle2 size={10} /> connected
                    </Badge>
                  ) : conn?.status === "error" ? (
                    <Badge tone="coral">
                      <XCircle size={10} /> error
                    </Badge>
                  ) : (
                    <Badge tone="slate">not connected</Badge>
                  )}
                  {connected && (
                    <Badge tone="violet">
                      <Lock size={9} /> encrypted
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{p.desc}</p>
                {connected && (conn?.display_name || conn?.hint) && (
                  <p className="mt-1 text-[10px] text-slate-400">{conn?.display_name ?? conn?.hint}</p>
                )}
                {conn?.last_error && <p className="mt-1 text-[10px] text-coral-400">{conn.last_error}</p>}
              </div>
              {connected && <DisconnectButton provider={p.key} />}
            </div>

            <div className="mt-3">
              {!connected && p.key === "bluesky" && <BlueskyConnect />}
              {!connected && p.key === "gmail" && <GmailConnect />}
              {!connected && p.key === "linkedin" && <LinkedInConnect />}
              {p.key === "instagram" && (
                <div className="flex items-start gap-2 rounded-lg border border-amberish-400/20 bg-amberish-400/[0.06] p-2.5 text-[10px] text-slate-400">
                  <ShieldAlert size={13} className="mt-0.5 shrink-0 text-amberish-400" />
                  We do not fake this. Instagram needs a Meta app with{" "}
                  <span className="text-slate-300">instagram_content_publish</span> and app review. The channel stays
                  visible and blocked until then.
                </div>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
