import type { BusinessProfile, Lead } from "@/lib/db/types";

export function draftFollowUp(
  lead: Lead,
  profile: BusinessProfile | null,
  step: 1 | 2 | 3 = 1,
): { subject: string; body: string } {
  const biz = profile?.name ?? "our team";
  const what = profile?.what_they_do ?? "help teams grow";
  const first = lead.name.split(" ")[0];
  const company = lead.company ?? "your team";

  if (step === 1) {
    return {
      subject: `${first}, quick question about ${company}`,
      body: `Hi ${first},

I saw ${company} is in ${lead.industry ?? "your space"} — we ${what} for teams like yours.

Most teams we talk to have the same leak: leads come in, the first follow-up goes out late, and the second never happens.

Worth a 12-minute look at where ${company} is losing warm leads? If not, I'll send one useful checklist and leave it there.

— ${biz}`,
    };
  }
  if (step === 2) {
    return {
      subject: `The checklist I mentioned, ${first}`,
      body: `Hi ${first},

Following up with the actual checklist (no pitch):

1. Score every inbound lead the day it arrives
2. First follow-up inside 24 hours
3. Second touch leads with proof, not a reminder

We used this with a ${lead.industry ?? "similar"} client and they booked three extra qualified calls in week one.

If it's useful, reply "yes" and I'll send the scoring sheet too.

— ${biz}`,
    };
  }
  return {
    subject: `Closing the loop, ${first}`,
    body: `Hi ${first},

Last note from me — I don't want to clutter your inbox.

If ${company} ever wants the follow-up system we use (scored leads + 3-step sequence), reply "later" and I'll check back next quarter.

Either way, the checklist above is yours to keep.

— ${biz}`,
  };
}
