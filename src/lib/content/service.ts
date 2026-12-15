import { z } from "zod";
import { one, query } from "@/lib/db/client";
import type { BusinessProfile, Channel } from "@/lib/db/types";
import { id } from "@/lib/utils/ids";
import { deriveBrandVoiceLocal, type BrandVoice } from "@/lib/ai/brand-voice";
import { localAssets } from "@/lib/ai/assets";
import { generateJSON } from "@/lib/ai/client";

export interface BriefRow {
  id: string;
  workspace_id: string;
  source: string;
  ref_id: string | null;
  goal: string | null;
  angle: string | null;
  status: string;
  created_at: string;
}

export interface AssetRow {
  id: string;
  brief_id: string;
  workspace_id: string;
  channel: Channel;
  body: string;
  media_url: string | null;
  variant: number;
  status: string;
  created_at: string;
}

export async function getVoice(workspaceId: string): Promise<BrandVoice> {
  const row = await one<{ voice: BrandVoice }>(
    "SELECT voice FROM brand_profiles WHERE workspace_id = $1",
    [workspaceId],
  );
  if (row?.voice && row.voice.tone) return row.voice;
  const profile = await one<BusinessProfile>(
    "SELECT * FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );
  return deriveBrandVoiceLocal(profile);
}

export async function createBrief(opts: {
  workspaceId: string;
  source?: string;
  refId?: string | null;
  goal?: string;
  angle?: string;
}): Promise<BriefRow> {
  const briefId = id("brief");
  await query(
    "INSERT INTO content_briefs (id, workspace_id, source, ref_id, goal, angle, status) VALUES ($1,$2,$3,$4,$5,$6,'draft')",
    [
      briefId,
      opts.workspaceId,
      opts.source ?? "manual",
      opts.refId ?? null,
      opts.goal ?? "generate qualified leads",
      opts.angle ?? "follow-up discipline",
    ],
  );
  return (await one<BriefRow>("SELECT * FROM content_briefs WHERE id = $1", [briefId]))!;
}

const ChannelEnum = z.enum(["linkedin", "bluesky", "email", "instagram", "x", "ad"]);
const AiAssets = z.object({
  assets: z.array(z.object({ channel: ChannelEnum, body: z.string().min(20) })),
});

export async function generateAssetsForBrief(workspaceId: string, briefId: string): Promise<AssetRow[]> {
  const brief = await one<BriefRow>("SELECT * FROM content_briefs WHERE id = $1", [briefId]);
  if (!brief) throw new Error("brief not found");
  const profile = await one<BusinessProfile>(
    "SELECT * FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );
  const voice = await getVoice(workspaceId);

  const input = {
    businessName: profile?.name ?? "Your business",
    whatTheyDo: profile?.what_they_do ?? "helps customers get results",
    industry: profile?.industry ?? "business",
    angle: brief.angle ?? "follow-up discipline",
    goal: brief.goal ?? "generate qualified leads",
    audience: profile?.icp?.titles?.[0] ?? "business owners",
    voice,
  };

  let assets = localAssets(input);

  if (process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY) {
    const result = await generateJSON({
      system:
        "You are a senior marketing content strategist. Return channel-native marketing copy in JSON. Each asset must be specific, concrete, and end with one clear CTA. No hashtags on LinkedIn. Bluesky must be under 295 characters.",
      user: JSON.stringify({
        business: profile,
        brief: { goal: brief.goal, angle: brief.angle },
        brandVoice: voice,
        channels: ["linkedin", "bluesky", "email", "instagram", "x", "ad"],
      }),
      schema: AiAssets,
      fallback: () => ({ assets: assets.map((a) => ({ channel: a.channel, body: a.body })) }),
    });
    const byChannel = new Map(result.data.assets.map((a) => [a.channel, a.body]));
    assets = assets.map((f) => ({ channel: f.channel, body: byChannel.get(f.channel) ?? f.body }));
  }

  await query("DELETE FROM content_assets WHERE brief_id = $1", [briefId]);
  const rows: AssetRow[] = [];
  for (const asset of assets) {
    const assetId = id("asset");
    await query(
      "INSERT INTO content_assets (id, brief_id, workspace_id, channel, body, variant, status) VALUES ($1,$2,$3,$4,$5,1,'draft')",
      [assetId, briefId, workspaceId, asset.channel, asset.body],
    );
    rows.push({
      id: assetId,
      brief_id: briefId,
      workspace_id: workspaceId,
      channel: asset.channel,
      body: asset.body,
      media_url: null,
      variant: 1,
      status: "draft",
      created_at: new Date().toISOString(),
    });
  }
  await query("UPDATE content_briefs SET status='generated' WHERE id=$1", [briefId]);
  return rows;
}

export async function getBriefWithAssets(briefId: string) {
  const brief = await one<BriefRow>("SELECT * FROM content_briefs WHERE id = $1", [briefId]);
  const assets = await query<AssetRow>("SELECT * FROM content_assets WHERE brief_id = $1 ORDER BY created_at", [
    briefId,
  ]);
  return { brief, assets };
}

export async function listBriefs(workspaceId: string) {
  return query<BriefRow & { asset_count: number }>(
    `SELECT b.*, (SELECT count(*)::int FROM content_assets a WHERE a.brief_id = b.id) AS asset_count
     FROM content_briefs b WHERE b.workspace_id = $1 ORDER BY b.created_at DESC`,
    [workspaceId],
  );
}

export async function scheduleAsset(opts: {
  workspaceId: string;
  assetId: string;
  when?: Date;
  channel?: Channel;
}) {
  const asset = await one<AssetRow>("SELECT * FROM content_assets WHERE id = $1 AND workspace_id = $2", [
    opts.assetId,
    opts.workspaceId,
  ]);
  if (!asset) throw new Error("asset not found");
  const postId = id("post");
  const when = opts.when ?? new Date();
  await query(
    "INSERT INTO scheduled_posts (id, workspace_id, asset_id, channel, scheduled_for, status) VALUES ($1,$2,$3,$4,$5,'queued')",
    [postId, opts.workspaceId, opts.assetId, opts.channel ?? asset.channel, when],
  );
  await query("UPDATE content_assets SET status='scheduled' WHERE id=$1", [asset.id]);
  return postId;
}
