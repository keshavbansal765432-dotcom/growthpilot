import { execute, meta, one, query, setMeta } from "@/lib/db/client";
import type { BusinessProfile, Channel, Lead, Stage } from "@/lib/db/types";
import { id } from "@/lib/utils/ids";
import { weekLabel } from "@/lib/utils/dates";
import { deriveBrandVoiceLocal } from "@/lib/ai/brand-voice";
import { localAssets } from "@/lib/ai/assets";
import { rescoreWorkspace } from "@/lib/scoring/engine";
import { runDiagnostics } from "@/lib/diagnostics/run";
import { generateV1 } from "@/lib/plan/generate";

const DAY = 86400_000;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const FIRST = ["Meera", "Arjun", "Ravi", "Sneha", "Karthik", "Priya", "Aditya", "Divya", "Rahul", "Nisha", "Vikram", "Ananya", "Harish", "Kavya", "Siddharth", "Pooja", "Tarun", "Riya", "Manish", "Deepa", "Rohan", "Ishita", "Naveen", "Shruti", "Ajay", "Tanvi", "Kunal", "Aisha", "Yash", "Leela", "Suresh", "Maya", "Gaurav", "Nandini", "Vivek", "Ritika", "Anil", "Sara", "Mohit", "Neha", "Sanjay", "Anjali", "Dev", "Megha", "Lakshmi", "Farhan", "Bhavna", "Amar", "Swati", "Nikhil", "Zoya", "Raghav", "Preeti", "Sameer", "Ira", "Vijay", "Kritika", "Arun", "Simran", "Prakash"];
const LAST = ["Iyer", "Sharma", "Patel", "Reddy", "Nair", "Menon", "Gupta", "Kapoor", "Rao", "Joshi", "Kulkarni", "Das", "Bose", "Chawla", "Mehta", "Verma", "Shetty", "Pillai", "Chatterjee", "Bansal", "Sethi", "Mishra", "Agarwal", "Fernandes", "Khan", "Malhotra", "Bhat", "Naidu", "Saxena", "Sinha"];
const COMPANIES = ["Northwind Labs", "Bloom & Co", "Kettle Coffee", "Aurora Skincare", "Tandem Studio", "Vertex Retail", "Saffron Kitchen", "Bluepeak", "Nimbus Works", "Craft & Clay", "Petal Post", "Hearth Home", "Loom Textiles", "Copperleaf", "Rivet Supply", "Mosaic Foods", "Zenith Fit", "Terra Organics", "Orbit Media", "Quill Agency"];

export interface SeedResult {
  leads: number;
  events: number;
  posts: number;
}

export async function seedWorkspace(workspaceId: string, profile: BusinessProfile): Promise<SeedResult> {
  const already = await meta(`seeded:${workspaceId}`);
  if (already) {
    await execute("DELETE FROM leads WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM lead_events WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM lead_scores WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM scheduled_posts WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM content_assets WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM content_briefs WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM post_metrics WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM diagnostics WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM growth_plans WHERE workspace_id = $1", [workspaceId]);
    await execute("DELETE FROM plan_step_reports WHERE workspace_id = $1", [workspaceId]);
  }

  const rand = rng(hash(workspaceId));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const iso = (offsetDays: number, jitterHours = 0) =>
    new Date(Date.now() - offsetDays * DAY - int(0, jitterHours) * 3600_000).toISOString();

  const industry = profile.industry ?? "Retail";
  const sizes: string[] = Array.isArray(profile.icp?.sizes) && profile.icp.sizes.length ? profile.icp.sizes : [profile.size_bucket ?? "1-10"];
  const primarySize = sizes[0];

  await execute(
    `INSERT INTO settings (workspace_id, publishing, avg_deal_paise) VALUES ($1, $2, $3)
     ON CONFLICT (workspace_id) DO UPDATE SET publishing = $2, avg_deal_paise = $3`,
    [
      workspaceId,
      { bluesky: "auto", linkedin: "approval", gmail: "auto", instagram: "off" },
      4500000,
    ],
  );

  const voice = deriveBrandVoiceLocal(profile);
  await execute(
    `INSERT INTO brand_profiles (workspace_id, voice, source) VALUES ($1,$2,'derived')
     ON CONFLICT (workspace_id) DO UPDATE SET voice=$2, updated_at=now()`,
    [workspaceId, voice],
  );

  // ---- sources & segments ----
  const sources: string[] = [];
  const pushN = (n: number, s: string) => { for (let i = 0; i < n; i++) sources.push(s); };
  pushN(26, "outbound"); pushN(14, "linkedin"); pushN(10, "bluesky"); pushN(6, "referral"); pushN(3, "website"); pushN(1, "webinar");

  const segments: string[] = [];
  const pushSeg = (n: number, s: string) => { for (let i = 0; i < n; i++) segments.push(s); };
  pushSeg(33, "Founders"); pushSeg(16, "Marketing leads"); pushSeg(11, "Agencies");

  const total = 60;
  let events = 0;
  const insertEvent = async (
    leadId: string,
    kind: string,
    at: string,
    payload: Record<string, any> = {},
  ) => {
    await query(
      "INSERT INTO lead_events (id, workspace_id, lead_id, kind, payload, occurred_at) VALUES ($1,$2,$3,$4,$5,$6)",
      [id("ev"), workspaceId, leadId, kind, payload, at],
    );
    events++;
  };

  const leadIds: string[] = [];
  let lastTouchByLead: Record<string, string | null> = {};

  for (let i = 0; i < total; i++) {
    const first = FIRST[i % FIRST.length];
    const last = LAST[Math.floor(i / FIRST.length) % LAST.length];
    const company = COMPANIES[i % COMPANIES.length];
    const leadId = id("lead");
    leadIds.push(leadId);

    let stage: Stage = "contacted";
    let archetype: "single" | "hot" | "active" | "cold" = "single";
    let sub: string | null = null;
    if (i >= 12 && i < 18) {
      archetype = "active";
      const subIdx = i - 12;
      stage = subIdx < 3 ? "qualified" : subIdx === 3 ? "demo" : "won";
      sub = stage;
    } else if (i >= 18 && i < 57) {
      archetype = "single";
      stage = "contacted";
    } else if (i >= 57) {
      archetype = "cold";
      stage = "new";
    } else {
      archetype = "hot";
      stage = "replied";
    }

    const createdDays = archetype === "cold" ? int(1, 5) : archetype === "active" ? int(10, 30) : int(25, 55);
    const createdAt = iso(createdDays, 12);
    const leadIndustry = rand() < 0.8 ? industry : pick(["Retail", "Services", "Ecommerce"]);
    const leadSize = rand() < 0.72 ? primarySize : pick(["solo", "1-10", "11-50", "51-200", "201-500", "500+"]);
    const country = rand() < 0.85 ? "India" : pick(["UAE", "Singapore", "United States"]);
    const segment = segments[i % segments.length];
    const source = sources[i % sources.length];
    const name = `${first} ${last}`;
    const email = `${first.toLowerCase()}.${last.toLowerCase()}${i}@${company.toLowerCase().replace(/[^a-z]/g, "")}.com`;

    const unsubscribed = i === 20 || i === 21;
    const bounced = i === 22;

    await query(
      `INSERT INTO leads (id, workspace_id, name, email, company, industry, size, country, source, stage, segment, notes, unsubscribed, bounced, last_touch_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        leadId, workspaceId, name, email, company, leadIndustry, leadSize, country, source, stage, segment,
        null, unsubscribed, bounced, null, createdAt,
      ],
    );

    const views = (n: number, fromDays: number) => {
      const paths = ["/pricing", "/pricing", "/case-study", "/", "/demo"];
      return Array.from({ length: n }).map((_, k) =>
        insertEvent(leadId, "page_view", iso(Math.max(0.2, fromDays - k * 0.7), 6), { path: paths[k % paths.length] }),
      );
    };

    let lastTouch: string | null = null;

    if (archetype === "single") {
      const sendAt = iso(Math.max(1, createdDays - 2), 6);
      await insertEvent(leadId, "email_sent", sendAt, { subject: "Quick question", template: "first_touch" });
      if (rand() < 0.7) await insertEvent(leadId, "email_open", iso(Math.max(0.5, createdDays - 3), 6), {});
      if (rand() < 0.25) await insertEvent(leadId, "email_click", iso(Math.max(0.4, createdDays - 4), 6), {});
      await views(int(0, 3), Math.max(1, createdDays - 6));
      lastTouch = sendAt;
    }

    if (archetype === "hot") {
      const send1 = iso(createdDays - 2, 6);
      const send2 = iso(createdDays - 9, 6);
      await insertEvent(leadId, "email_sent", send1, { subject: "Worth a look?", template: "first_touch" });
      await insertEvent(leadId, "email_sent", send2, { subject: "Case study inside", template: "followup_1" });
      await views(int(4, 6), Math.max(2, createdDays - 12));
      await insertEvent(leadId, "email_open", iso(11, 8), {});
      await insertEvent(leadId, "email_open", iso(9, 8), {});
      await insertEvent(leadId, "email_click", iso(10, 6), { url: "/case-study" });
      const replyAt = iso(int(9, 14), 6);
      await insertEvent(leadId, "reply", replyAt, {
        excerpt: "Interesting — send me the case study and pricing.",
      });
      lastTouch = replyAt;
    }

    if (archetype === "active") {
      await insertEvent(leadId, "email_sent", iso(createdDays - 3, 6), { subject: "Two slots this week?" });
      await insertEvent(leadId, "email_open", iso(8, 8), {});
      await insertEvent(leadId, "email_click", iso(7, 8), { url: "/demo" });
      await insertEvent(leadId, "reply", iso(6, 8), { excerpt: "Yes, Thursday works." });
      await views(int(4, 6), Math.max(2, createdDays - 8));
      lastTouch = iso(int(0, 3), 6);
      if (stage === "won") {
        await insertEvent(leadId, "meeting", iso(2, 6), { outcome: "closed_won" });
        await insertEvent(leadId, "note", iso(1, 4), { text: "Signed. Send onboarding pack." });
      } else if (stage === "demo") {
        await insertEvent(leadId, "meeting", iso(2, 6), { outcome: "demo_booked" });
      } else {
        await insertEvent(leadId, "meeting", iso(4, 6), { outcome: "discovery_done" });
      }
    }

    if (archetype === "cold") {
      await views(int(1, 2), Math.max(0.2, createdDays - 1));
      lastTouch = null;
    }

    await query("UPDATE leads SET last_touch_at = $2 WHERE id = $1", [leadId, lastTouch]);
    lastTouchByLead[leadId] = lastTouch;
  }

  // ---- sequences ----
  const seqDefs = [
    {
      name: "3-step warm follow-up",
      steps: [
        { day: 0, subject: "Quick question", channel: "email" },
        { day: 2, subject: "The checklist", channel: "email" },
        { day: 5, subject: "Closing the loop", channel: "email" },
      ],
    },
    {
      name: "Proof-led revival",
      steps: [
        { day: 0, subject: "Case study for {{company}}", channel: "email" },
        { day: 3, subject: "One number that matters", channel: "email" },
      ],
    },
    {
      name: "LinkedIn warm touch",
      steps: [
        { day: 0, subject: "Connect + note", channel: "linkedin" },
        { day: 4, subject: "Share a relevant post", channel: "linkedin" },
      ],
    },
  ];
  for (const s of seqDefs) {
    await query("INSERT INTO sequences (id, workspace_id, name, steps) VALUES ($1,$2,$3,$4)", [
      id("seq"), workspaceId, s.name, s.steps,
    ]);
  }

  // ---- content + historical posts ----
  const briefAngle = "proof-led follow-up";
  const assets = localAssets({
    businessName: profile.name,
    whatTheyDo: profile.what_they_do ?? "helps customers grow",
    industry: profile.industry ?? "business",
    angle: briefAngle,
    goal: profile.goal ?? "generate qualified leads",
    audience: profile.icp?.titles?.[0] ?? "business owners",
    voice,
  });

  const brief = id("brief");
  await query(
    "INSERT INTO content_briefs (id, workspace_id, source, goal, angle, status, created_at) VALUES ($1,$2,'finding',$3,$4,'generated',$5)",
    [brief, workspaceId, profile.goal ?? "generate qualified leads", briefAngle, iso(12, 4)],
  );
  const assetRows: { id: string; channel: Channel; body: string }[] = [];
  for (const a of assets) {
    const assetId = id("asset");
    await query(
      "INSERT INTO content_assets (id, brief_id, workspace_id, channel, body, variant, status, created_at) VALUES ($1,$2,$3,$4,$5,1,$6,$7)",
      [assetId, brief, workspaceId, a.channel, a.body, "published", iso(12, 4)],
    );
    assetRows.push({ id: assetId, channel: a.channel, body: a.body });
  }

  const postChannels: Channel[] = ["bluesky", "linkedin", "bluesky", "linkedin", "bluesky", "linkedin"];
  let posts = 0;
  for (let i = 0; i < postChannels.length; i++) {
    const channel = postChannels[i];
    const asset = assetRows.find((a) => a.channel === channel) ?? assetRows[0];
    const postId = id("post");
    const when = iso(int(15, 30), 6);
    await query(
      `INSERT INTO scheduled_posts (id, workspace_id, asset_id, channel, scheduled_for, status, external_meta)
       VALUES ($1,$2,$3,$4,$5,'published',$6)`,
      [postId, workspaceId, asset.id, channel, when, { seeded: true }],
    );
    await query(
      "INSERT INTO post_metrics (id, workspace_id, scheduled_post_id, impressions, clicks, likes, comments, captured_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        id("pm"), workspaceId, postId, int(180, 900), int(4, 38), int(8, 70), int(0, 9), when,
      ],
    );
    posts++;
  }

  // two upcoming queued posts
  for (let i = 0; i < 2; i++) {
    const asset = assetRows.find((a) => a.channel === (i === 0 ? "bluesky" : "linkedin")) ?? assetRows[0];
    const postId = id("post");
    await query(
      "INSERT INTO scheduled_posts (id, workspace_id, asset_id, channel, scheduled_for, status) VALUES ($1,$2,$3,$4,$5,'queued')",
      [postId, workspaceId, asset.id, i === 0 ? "bluesky" : "linkedin", new Date(Date.now() + (i + 1) * DAY).toISOString()],
    );
    posts++;
  }

  // ---- scores → diagnostics → plan ----
  await rescoreWorkspace(workspaceId);
  await runDiagnostics(workspaceId);
  await generateV1(workspaceId, profile, "onboarding");

  // ---- weekly digest ----
  const stats = {
    posts: postChannels.length,
    leads: total,
    replies: 12,
    meetings: 6,
  };
  await query(
    "INSERT INTO digests (id, workspace_id, week_of, body_md, stats) VALUES ($1,$2,$3,$4,$5)",
    [
      id("digest"),
      workspaceId,
      weekLabel(),
      `## Your week in growth\n\n**${stats.posts} posts** published · **${stats.replies} replies** · **${stats.meetings} meetings** booked.\n\n**What worked:** proof-led follow-ups got most replies. **What didn't:** one-touch outreach — 68% of leads got a single email and no second touch.\n\n**Next week:** turn on the 3-step sequence, revive the hot leads that went quiet, and publish a case study post.`,
      stats,
    ],
  );

  await setMeta(`seeded:${workspaceId}`, "1");
  return { leads: total, events, posts };
}
