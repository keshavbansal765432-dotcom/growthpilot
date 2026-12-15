import { redirect } from "next/navigation";
import { getCurrentUser } from "./session";
import { createWorkspaceForUser, getWorkspace, userWorkspaceIds } from "@/lib/workspace";
import { one } from "@/lib/db/client";

export interface CurrentContext {
  user: { id: string; email: string; name: string | null; image: string | null };
  workspaceId: string;
  hasProfile: boolean;
  slug: string;
  name: string;
}

export async function requireWorkspace(): Promise<CurrentContext> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const ids = await userWorkspaceIds(user.id);
  let workspaceId = ids[0];
  if (!workspaceId) {
    const ws = await createWorkspaceForUser(user.id, user.name ?? "My workspace");
    workspaceId = ws.id;
  }
  const ws = await getWorkspace(workspaceId);
  if (!ws) redirect("/login");
  const profile = await one<{ complete: boolean }>(
    "SELECT complete FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );
  return {
    user,
    workspaceId: workspaceId!,
    hasProfile: Boolean(profile?.complete),
    slug: ws.slug,
    name: ws.name,
  };
}
