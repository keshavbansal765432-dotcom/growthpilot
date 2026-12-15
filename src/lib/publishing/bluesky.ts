import { BskyAgent } from "@atproto/api";
import { resolveCreds } from "./creds";

export interface PublishResult {
  ok: boolean;
  url?: string;
  externalId?: string;
  meta?: Record<string, any>;
  error?: string;
}

export async function postToBluesky(workspaceId: string, text: string): Promise<PublishResult> {
  const creds = await resolveCreds(workspaceId, "bluesky");
  if (!creds) {
    return { ok: false, error: "Bluesky is not connected. Connect it in Connections." };
  }
  try {
    const agent = new BskyAgent({ service: "https://bsky.social" });
    await agent.login({ identifier: creds.handle, password: creds.app_password });
    const trimmed = text.slice(0, 295);
    const res = await agent.post({ text: trimmed, createdAt: new Date().toISOString() });
    const handle = agent.session?.handle ?? creds.handle;
    const rkey = res.uri.split("/").pop();
    return {
      ok: true,
      url: `https://bsky.app/profile/${handle}/post/${rkey}`,
      externalId: res.uri,
      meta: { uri: res.uri, cid: res.cid, handle },
    };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}

export async function deleteBlueskyPost(workspaceId: string, uri: string): Promise<PublishResult> {
  const creds = await resolveCreds(workspaceId, "bluesky");
  if (!creds) return { ok: false, error: "Bluesky not connected" };
  try {
    const agent = new BskyAgent({ service: "https://bsky.social" });
    await agent.login({ identifier: creds.handle, password: creds.app_password });
    await agent.deletePost(uri);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}
