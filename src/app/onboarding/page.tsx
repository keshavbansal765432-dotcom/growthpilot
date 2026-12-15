import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { OnboardingWizard } from "@/components/onboarding/wizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const isGuest = user.email.endsWith("@guest.growthpilot.local");
  const identity = isGuest ? "Private workspace" : user.email;
  return <OnboardingWizard defaultName={isGuest ? "" : user.name ?? ""} email={identity} />;
}
