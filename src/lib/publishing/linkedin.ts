import { resolveCreds } from "./creds";

export interface PublishResult {
  ok: boolean;
  url?: string;
  externalId?: string;
  meta?: Record<string, any>;
  error?: string;
}

const API = "https://api.linkedin.com";

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "LinkedIn-Version": "202411",
    "X-Restli-Protocol-Version": "2.0.0",
  };
}

async function personUrn(token: string, externalId?: string | null): Promise<string> {
  if (externalId) return `urn:li:person:${externalId}`;
  const res = await fetch(`${API}/v2/userinfo`, { headers: headers(token) });
  if (!res.ok) throw new Error(`userinfo ${res.status}`);
  const json: any = await res.json();
  if (!json.sub) throw new Error("No LinkedIn subject in userinfo");
  return `urn:li:person:${json.sub}`;
}

export async function postToLinkedIn(workspaceId: string, text: string): Promise<PublishResult> {
  const creds = await resolveCreds(workspaceId, "linkedin");
  if (!creds?.access_token) {
    return { ok: false, error: "LinkedIn is not connected. Connect it in Connections." };
  }
  try {
    const author = await personUrn(creds.access_token, creds.external_id);
    const res = await fetch(`${API}/rest/posts`, {
      method: "POST",
      headers: headers(creds.access_token),
      body: JSON.stringify({
        author,
        commentary: text.slice(0, 2900),
        visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED" },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { ok: false, error: `LinkedIn ${res.status}: ${body.slice(0, 240)}` };
    }
    const urn = res.headers.get("x-restli-id") ?? "";
    return {
      ok: true,
      url: urn ? `https://www.linkedin.com/feed/update/${urn}` : "https://www.linkedin.com/feed/",
      externalId: urn,
      meta: { urn },
    };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}

export async function deleteLinkedInPost(workspaceId: string, urn: string): Promise<PublishResult> {
  const creds = await resolveCreds(workspaceId, "linkedin");
  if (!creds?.access_token) return { ok: false, error: "LinkedIn not connected" };
  try {
    const res = await fetch(`${API}/rest/posts/${encodeURIComponent(urn)}`, {
      method: "DELETE",
      headers: headers(creds.access_token),
    });
    if (!res.ok) return { ok: false, error: `LinkedIn ${res.status}` };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}
