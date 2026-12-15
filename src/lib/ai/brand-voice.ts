import type { BusinessProfile } from "@/lib/db/types";

export interface BrandVoice {
  tone: string;
  vocabulary: string[];
  do: string[];
  dont: string[];
  sample_openers: string[];
}

export function deriveBrandVoiceLocal(profile: BusinessProfile | null): BrandVoice {
  const industry = (profile?.industry ?? "business").toLowerCase();
  const size = profile?.size_bucket ?? "small";
  const what = profile?.what_they_do ?? "help customers get results";
  const warm = ["d2c", "food", "coffee", "wellness", "fitness", "beauty", "lifestyle"].some((k) =>
    industry.includes(k),
  );
  const technical = ["saas", "software", "tech", "fintech", "developer"].some((k) => industry.includes(k));
  return {
    tone: warm ? "warm, human, lightly playful" : technical ? "clear, credible, no hype" : "direct and practical",
    vocabulary: warm
      ? ["ritual", "small batch", "everyday", "you", "we"]
      : technical
        ? ["pipeline", "conversion", "signal", "workflow", "measurable"]
        : ["growth", "follow-up", "proof", "customers", "results"],
    do: [
      "Lead with a concrete outcome, not a slogan",
      "Use one clear call to action per post",
      "Cite a real number or example when possible",
      warm ? "Write like a person, not a brand account" : "Keep sentences short and specific",
    ],
    dont: [
      "No emoji spam",
      "No generic 'in today's fast-paced world' openings",
      "Never promise results without proof",
      "Avoid jargon that a " + size + " business owner would not say",
    ],
    sample_openers: [
      `Most ${industry} teams get this wrong twice.`,
      `We ${what} — but the interesting part is how.`,
      `Three things we learned working with ${size} businesses this month.`,
    ],
  };
}
