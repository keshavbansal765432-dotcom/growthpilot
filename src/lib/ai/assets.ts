import type { Channel } from "@/lib/db/types";
import type { BrandVoice } from "./brand-voice";

export interface AssetInput {
  businessName: string;
  whatTheyDo: string;
  industry: string;
  angle: string;
  goal: string;
  audience: string;
  voice: BrandVoice;
}

export interface GeneratedAsset {
  channel: Channel;
  body: string;
}

const HASHTAGS = (industry: string) =>
  `#${industry.replace(/\s+/g, "")} #growth #smallbusiness #marketing`;

export function localAssets(input: AssetInput): GeneratedAsset[] {
  const { businessName, whatTheyDo, industry, angle, goal, audience, voice } = input;
  const hook = `Most ${audience} don't have a ${angle} problem. They have a follow-up problem.`;
  const proof = `A ${industry} client of ${businessName} applied one change to their ${angle} and booked 3 more qualified calls the same week.`;
  const cta = `Reply "PLAN" and we'll send the exact checklist.`;

  return [
    {
      channel: "linkedin",
      body: `${hook}

${businessName} ${whatTheyDo}. The pattern we see across ${industry} teams:

• Leads come in with real intent
• The first follow-up goes out late
• The second follow-up never happens

${proof}

If ${goal} is on your list this quarter, start here:
1. Score every lead
2. Follow up within 24 hours
3. Send a second touch with proof, not a reminder

${cta}`,
    },
    {
      channel: "bluesky",
      body: `${hook}

We work with ${industry} teams on ${whatTheyDo}. The fix is boring: score the lead, follow up within 24h, send proof on touch two.

${cta}`.slice(0, 290),
    },
    {
      channel: "email",
      body: `Subject: The ${angle} fix nobody talks about

Hi {{first_name}},

${hook}

Here's what changed for one ${industry} client:
${proof}

Three moves that did the work:
1. Every lead scored, not skimmed
2. First follow-up inside 24 hours
3. Second touch led with proof

Want the checklist we use? ${cta}

— ${businessName}`,
    },
    {
      channel: "instagram",
      body: `${hook} 🧵

The ${angle} playbook, condensed:
1️⃣ Score every lead
2️⃣ Follow up within 24h
3️⃣ Touch two = proof, not "just checking in"

${proof}

${cta}

${HASHTAGS(industry)}`,
    },
    {
      channel: "x",
      body: `1/ ${hook}

2/ The ${angle} playbook we use with ${industry} teams:
• score every lead
• follow up <24h
• touch 2 leads with proof

3/ ${proof} ${cta}`,
    },
    {
      channel: "ad",
      body: `${businessName} — ${whatTheyDo}.
Stop losing leads to slow follow-up.
Get a scored pipeline and a 3-step follow-up in one place.
Start free → {{link}}`,
    },
  ];
}
