import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mono mb-2 text-brand-300/80">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-white lg:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  className,
  children,
  ...rest
}: { className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card", className)} {...rest}>
      {children}
    </div>
  );
}

export function Kpi({
  label,
  value,
  sub,
  tone = "slate",
  href,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "slate" | "brand" | "mint" | "amber" | "coral";
  href?: string;
}) {
  const dot = {
    slate: "bg-slate-400",
    brand: "bg-brand-400",
    mint: "bg-mint-400",
    amber: "bg-amberish-400",
    coral: "bg-coral-400",
  }[tone];
  const inner = (
    <div className={cn("card card-pad card-hover h-full", href && "block")}>
      <div className="flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</p>
      </div>
      <p className="kpi mt-2">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

const TONES: Record<string, string> = {
  slate: "border-white/10 bg-white/[0.05] text-slate-300",
  brand: "border-brand-500/30 bg-brand-500/10 text-brand-300",
  mint: "border-mint-400/25 bg-mint-400/10 text-mint-400",
  amber: "border-amberish-400/30 bg-amberish-400/10 text-amberish-400",
  coral: "border-coral-500/30 bg-coral-500/10 text-coral-400",
  violet: "border-violet-400/30 bg-violet-400/10 text-violet-300",
};

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return <span className={cn("pill", TONES[tone], className)}>{children}</span>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 text-slate-500">{icon}</div>}
      <p className="text-sm font-medium text-slate-200">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, max = 100, tone = "brand" }: { value: number; max?: number; tone?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const bar = tone === "mint" ? "from-mint-500 to-mint-400" : "from-brand-600 to-brand-400";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={cn("h-full rounded-full bg-gradient-to-r", bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold text-white">{children}</h2>
      {action}
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200">{value}</span>
    </div>
  );
}

export function Callout({
  tone = "brand",
  title,
  children,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border p-3 text-xs leading-relaxed", TONES[tone])}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      {children}
    </div>
  );
}
