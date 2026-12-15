"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { execute, one } from "@/lib/db/client";
import { requireWorkspace } from "@/lib/auth/require";
import { deriveBrandVoiceLocal } from "@/lib/ai/brand-voice";
import type { BusinessProfile } from "@/lib/db/types";
import { seedWorkspace } from "@/lib/seed/seed";
import { logAudit } from "@/lib/actions/audit";

const Schema = z.object({
  name: z.string().min(1).max(120),
  what: z.string().min(3).max(400),
  industry: z.string().min(2),
  size: z.string().min(1),
  products: z.string().max(600).optional().default(""),
  goal: z.string().min(2),
  channels: z.array(z.string()).default([]),
  competitor: z.string().max(120).optional().default(""),
  titles: z.string().max(300).optional().default(""),
});

export async function completeOnboarding(input: z.input<typeof Schema>) {
  const parsed = Schema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Please complete the required fields." };
  const data = parsed.data;
  const ctx = await requireWorkspace();

  const icp = {
    industries: [data.industry],
    sizes: [data.size],
    geographies: ["India"],
    titles: data.titles
      ? data.titles.split(",").map((t) => t.trim()).filter(Boolean)
      : [`${data.industry} founder`, "marketing lead"],
    pain: data.goal,
  };

  await execute(
    `INSERT INTO business_profiles (workspace_id, name, what_they_do, industry, size_bucket, products, goal, channels, competitor, icp, complete)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)
     ON CONFLICT (workspace_id) DO UPDATE SET name=$2, what_they_do=$3, industry=$4, size_bucket=$5, products=$6, goal=$7, channels=$8, competitor=$9, icp=$10, complete=true, updated_at=now()`,
    [
      ctx.workspaceId,
      data.name,
      data.what,
      data.industry,
      data.size,
      data.products.split(/[,\n]/).map((p) => p.trim()).filter(Boolean),
      data.goal,
      data.channels,
      data.competitor || null,
      icp,
    ],
  );

  const profile = (await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]))!;

  await execute(
    `INSERT INTO brand_profiles (workspace_id, voice, source) VALUES ($1,$2,'derived')
     ON CONFLICT (workspace_id) DO UPDATE SET voice=$2, source='derived', updated_at=now()`,
    [ctx.workspaceId, deriveBrandVoiceLocal(profile)],
  );

  await execute(
    `INSERT INTO settings (workspace_id) VALUES ($1) ON CONFLICT (workspace_id) DO NOTHING`,
    [ctx.workspaceId],
  );

  await seedWorkspace(ctx.workspaceId, profile);
  await logAudit({
    workspaceId: ctx.workspaceId,
    actor: "user",
    action: "onboarding.completed",
    meta: { industry: data.industry, size: data.size, goal: data.goal },
  });

  redirect("/");
}
