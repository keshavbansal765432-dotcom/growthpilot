"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icons from "lucide-react";
import { NAV, SECONDARY_NAV, type NavItem } from "@/lib/utils/nav";
import { cn } from "@/lib/utils/cn";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = (Icons as any)[item.icon] ?? Icons.Circle;
  return (
    <Link
      href={item.href}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
        active
          ? "bg-brand-600/15 text-white ring-1 ring-inset ring-brand-500/30"
          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100",
      )}
    >
      <Icon size={17} className={cn(active ? "text-brand-300" : "text-slate-500 group-hover:text-slate-300")} />
      <span>{item.label}</span>
      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-mint-400" />}
    </Link>
  );
}

export function Shell({
  children,
  workspaceName,
  userLabel,
  growthScore,
}: {
  children: React.ReactNode;
  workspaceName: string;
  userLabel: string;
  growthScore: number;
}) {
  const pathname = usePathname();
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/[0.07] bg-ink-950/60 px-4 py-5 backdrop-blur-xl lg:flex">
        <Link href="/" className="mb-7 flex items-center gap-2.5 px-1">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-mint-500 text-ink-950 shadow-glow">
            <Icons.Rocket size={18} strokeWidth={2.4} />
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight text-white">GrowthPilot</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-slate-500">Autopilot CMO</span>
          </span>
        </Link>

        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item)} />
          ))}
        </nav>

        <div className="my-4 divider" />
        <nav className="flex flex-col gap-1">
          {SECONDARY_NAV.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item)} />
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="mono">Growth score</p>
            <div className="mt-1 flex items-end justify-between">
              <span className="text-2xl font-semibold text-white">{growthScore}</span>
              <span className="text-[11px] text-slate-500">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-mint-400"
                style={{ width: `${growthScore}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 px-1 text-xs text-slate-500">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[10px] font-semibold text-slate-200">
              {userLabel.slice(0, 2).toUpperCase()}
            </span>
            <span className="truncate">{userLabel}</span>
            <form action="/api/auth/signout" method="post" className="ml-auto">
              <button title="Sign out" className="text-slate-500 transition hover:text-slate-200">
                <Icons.LogOut size={14} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/[0.07] bg-ink-950/70 px-4 py-3 backdrop-blur-xl lg:px-8">
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-mint-500 text-ink-950">
              <Icons.Rocket size={16} strokeWidth={2.4} />
            </span>
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{workspaceName}</p>
            <p className="text-[11px] text-slate-500">Growth autopilot · explainable by design</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="pill border-mint-400/25 bg-mint-400/10 text-mint-400">
              <Icons.Sparkles size={11} /> {growthScore}
            </span>
            <Link href="/growth/plan" className="btn-primary btn-sm hidden sm:inline-flex">
              <Icons.Zap size={14} /> Run today&apos;s growth
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
