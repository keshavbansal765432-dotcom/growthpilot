export const TZ = "Asia/Kolkata";

export function fmtDate(d: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  return new Date(d).toLocaleDateString("en-IN", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    ...opts,
  });
}

export function fmtDateTime(d: string | Date): string {
  return new Date(d).toLocaleString("en-IN", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 86400_000);
}

export function addDays(d: Date | string, n: number): Date {
  return new Date(new Date(d).getTime() + n * 86400_000);
}

export function startOfDay(d: Date | string): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function weekLabel(d = new Date()): string {
  const start = startOfDay(d);
  const day = start.getDay();
  const monday = addDays(start, day === 0 ? -6 : 1 - day);
  return fmtDate(monday, { year: "numeric" });
}
