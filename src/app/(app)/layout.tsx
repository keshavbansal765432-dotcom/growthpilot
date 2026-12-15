import { redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/require";
import { Shell } from "@/components/shell/shell";
import { getDashboardMetrics } from "@/lib/analytics/metrics";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireWorkspace();
  if (!ctx.hasProfile) redirect("/onboarding");
  const metrics = await getDashboardMetrics(ctx.workspaceId);
  return (
    <Shell
      workspaceName={ctx.name}
      userLabel={ctx.user.name ?? ctx.user.email}
      growthScore={metrics.growthScore}
    >
      {children}
    </Shell>
  );
}
