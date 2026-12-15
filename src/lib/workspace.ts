import { one, query } from "@/lib/db/client";
import { id } from "@/lib/utils/ids";

export interface Workspace {
  id: string;
  owner_user_id: string;
  name: string;
  slug: string;
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "workspace"
  );
}

export async function getWorkspace(workspaceId: string): Promise<Workspace | null> {
  return one<Workspace>("SELECT * FROM workspaces WHERE id = $1", [workspaceId]);
}

export async function getWorkspaceBySlug(slug: string): Promise<Workspace | null> {
  return one<Workspace>("SELECT * FROM workspaces WHERE slug = $1", [slug]);
}

export async function createWorkspaceForUser(userId: string, name: string): Promise<Workspace> {
  const existing = await one<Workspace>("SELECT * FROM workspaces WHERE owner_user_id = $1 LIMIT 1", [userId]);
  if (existing) return existing;
  const wsId = id("ws");
  const base = slugify(name);
  const taken = await one<{ c: string }>("SELECT count(*)::text AS c FROM workspaces WHERE slug = $1", [base]);
  const slug = Number(taken?.c ?? 0) > 0 ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
  await query("INSERT INTO workspaces (id, owner_user_id, name, slug) VALUES ($1,$2,$3,$4)", [
    wsId,
    userId,
    name,
    slug,
  ]);
  return { id: wsId, owner_user_id: userId, name, slug };
}

export async function userWorkspaceIds(userId: string): Promise<string[]> {
  const rows = await query<{ id: string }>("SELECT id FROM workspaces WHERE owner_user_id = $1", [userId]);
  return rows.map((r) => r.id);
}
