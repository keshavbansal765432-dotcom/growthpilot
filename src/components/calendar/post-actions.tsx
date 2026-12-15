"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, ExternalLink, Loader2, Send, Undo2 } from "lucide-react";
import { publishPostAction, undoPostAction } from "@/app/(app)/calendar/actions";

export function PostActions({
  postId,
  status,
  url,
}: {
  postId: string;
  status: string;
  url: string | null;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();

  const run = (kind: "publish" | "approve" | "undo") =>
    start(async () => {
      if (kind === "undo") {
        const r = await undoPostAction(postId);
        setMsg(r.ok ? "Undone" : r.error ?? "Could not undo");
      } else {
        const r = await publishPostAction(postId, kind === "approve");
        setMsg(r.status === "published" ? "Published" : r.status === "awaiting_approval" ? "Sent for approval" : r.error ?? r.status);
      }
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
          <ExternalLink size={12} /> View
        </a>
      )}
      {(status === "queued" || status === "blocked" || status === "failed") && (
        <button disabled={pending} onClick={() => run("publish")} className="btn-ghost btn-sm">
          {pending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Publish
        </button>
      )}
      {status === "awaiting_approval" && (
        <button disabled={pending} onClick={() => run("approve")} className="btn-primary btn-sm">
          {pending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Approve
        </button>
      )}
      {status === "published" && (
        <button disabled={pending} onClick={() => run("undo")} className="btn-danger btn-sm">
          {pending ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />} Undo
        </button>
      )}
      {msg && <span className="text-[10px] text-slate-400">{msg}</span>}
    </div>
  );
}

export function SchedulerButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await (await import("@/app/(app)/calendar/actions")).runSchedulerAction();
            setMsg(`${res.processed} due post${res.processed === 1 ? "" : "s"} processed`);
            router.refresh();
          })
        }
        className="btn-ghost btn-sm"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}
        Run scheduler
      </button>
      {msg && <span className="text-[10px] text-slate-500">{msg}</span>}
    </div>
  );
}
