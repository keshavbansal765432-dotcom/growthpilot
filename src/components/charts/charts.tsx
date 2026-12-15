import { cn } from "@/lib/utils/cn";

export function FunnelChart({ data }: { data: { stage: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const colors = ["bg-slate-500/60", "bg-brand-500/60", "bg-brand-400/70", "bg-mint-500/70", "bg-mint-400/80", "bg-amberish-400/80"];
  return (
    <div className="space-y-2.5">
      {data.map((d, i) => (
        <div key={d.stage} className="group">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="capitalize text-slate-400">{d.stage}</span>
            <span className="font-medium text-slate-200">{d.count}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={cn("h-full rounded-full transition-all", colors[i % colors.length])}
              style={{ width: `${Math.max(3, (d.count / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ data, className }: { data: number[]; className?: string }) {
  const max = Math.max(1, ...data);
  const min = Math.min(...data);
  const pts = data
    .map((v, i) => {
      const x = (i / Math.max(1, data.length - 1)) * 100;
      const y = 30 - ((v - min) / Math.max(1, max - min)) * 26;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={cn("h-10 w-full", className)}>
      <polyline points={pts} fill="none" stroke="url(#spark)" strokeWidth="2" strokeLinecap="round" />
      <defs>
        <linearGradient id="spark" x1="0" x2="1">
          <stop offset="0%" stopColor="#338dff" />
          <stop offset="100%" stopColor="#34e0b0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function BarChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-36 items-end gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="text-[10px] text-slate-500">{d.value}</span>
          <div
            className="w-full rounded-t-md bg-gradient-to-t from-brand-700/60 to-brand-400/80"
            style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
          />
          <span className="truncate text-[10px] text-slate-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
