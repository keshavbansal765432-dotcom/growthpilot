"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Link2, Loader2, Unplug } from "lucide-react";
import {
  connectBlueskyAction,
  connectGmailAction,
  connectLinkedInAction,
  disconnectAction,
} from "@/app/(app)/connections/actions";

type Result = { ok: boolean; text: string } | null;

function ResultLine({ result }: { result: Result }) {
  if (!result) return null;
  return <p className={`text-[10px] ${result.ok ? "text-mint-400" : "text-coral-400"}`}>{result.text}</p>;
}

export function BlueskyConnect() {
  const [handle, setHandle] = useState("");
  const [pw, setPw] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  const router = useRouter();
  return (
    <div className="space-y-2">
      <input className="input" placeholder="handle.bsky.social" value={handle} onChange={(e) => setHandle(e.target.value)} />
      <input
        className="input"
        type="password"
        placeholder="App password (xxxx-xxxx-xxxx-xxxx)"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
      />
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await connectBlueskyAction({ handle, appPassword: pw });
            setResult({ ok: res.ok, text: res.message });
            if (res.ok) {
              setHandle("");
              setPw("");
            }
            router.refresh();
          })
        }
        className="btn-primary btn-sm w-full"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />} Connect Bluesky
      </button>
      <ResultLine result={result} />
    </div>
  );
}

export function GmailConnect() {
  const [user, setUser] = useState("");
  const [pw, setPw] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  const router = useRouter();
  return (
    <div className="space-y-2">
      <input className="input" placeholder="you@gmail.com" value={user} onChange={(e) => setUser(e.target.value)} />
      <input
        className="input"
        type="password"
        placeholder="16-char Gmail app password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
      />
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await connectGmailAction({ user, appPassword: pw });
            setResult({ ok: res.ok, text: res.message });
            if (res.ok) {
              setUser("");
              setPw("");
            }
            router.refresh();
          })
        }
        className="btn-primary btn-sm w-full"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />} Connect Gmail
      </button>
      <ResultLine result={result} />
    </div>
  );
}

export function LinkedInConnect() {
  const [token, setToken] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  const router = useRouter();
  return (
    <div className="space-y-2">
      <input
        className="input"
        type="password"
        placeholder="LinkedIn access token (w_member_social)"
        value={token}
        onChange={(e) => setToken(e.target.value)}
      />
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await connectLinkedInAction({ accessToken: token });
            setResult({ ok: res.ok, text: res.message });
            if (res.ok) setToken("");
            router.refresh();
          })
        }
        className="btn-primary btn-sm w-full"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : <KeyRound size={13} />} Save LinkedIn token
      </button>
      <p className="text-[10px] leading-relaxed text-slate-500">
        Create a token with <span className="text-slate-300">openid profile w_member_social</span> in your LinkedIn
        developer app, then paste it here. It is encrypted before storage.
      </p>
      <ResultLine result={result} />
    </div>
  );
}

export function DisconnectButton({ provider }: { provider: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() =>
        start(async () => {
          await disconnectAction(provider);
          router.refresh();
        })
      }
      className="btn-ghost btn-sm"
    >
      {pending ? <Loader2 size={12} className="animate-spin" /> : <Unplug size={12} />} Disconnect
    </button>
  );
}
