import { one } from "@/lib/db/client";

export type Policy = "auto" | "approval" | "off";

export interface PublishingSettings {
  publishing: Record<string, Policy>;
  undo_window_min: number;
  quiet_hours: { start: number; end: number };
  avg_deal_paise: number;
}

export const DEFAULT_PUBLISHING: Record<string, Policy> = {
  bluesky: "auto",
  linkedin: "approval",
  gmail: "auto",
  instagram: "off",
};

export async function getPublishingSettings(workspaceId: string): Promise<PublishingSettings> {
  const row = await one<{
    publishing: Record<string, Policy>;
    undo_window_min: number;
    quiet_hours: { start: number; end: number };
    avg_deal_paise: string;
  }>("SELECT publishing, undo_window_min, quiet_hours, avg_deal_paise FROM settings WHERE workspace_id = $1", [
    workspaceId,
  ]);
  return {
    publishing: { ...DEFAULT_PUBLISHING, ...(row?.publishing ?? {}) },
    undo_window_min: row?.undo_window_min ?? 30,
    quiet_hours: row?.quiet_hours ?? { start: 22, end: 7 },
    avg_deal_paise: Number(row?.avg_deal_paise ?? 4500000),
  };
}

export function inQuietHours(q: { start: number; end: number }, now = new Date()): boolean {
  const istHour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(now),
  );
  if (q.start === q.end) return false;
  if (q.start < q.end) return istHour >= q.start && istHour < q.end;
  return istHour >= q.start || istHour < q.end;
}
