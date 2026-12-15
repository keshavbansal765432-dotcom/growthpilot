"use server";

import { revalidatePath } from "next/cache";
import nodemailer from "nodemailer";
import { BskyAgent } from "@atproto/api";
import { requireWorkspace } from "@/lib/auth/require";
import { logAudit } from "@/lib/actions/audit";
import { encryptionReady } from "@/lib/crypto/secret-box";
import { removeConnection, saveConnection } from "@/lib/publishing/creds";

function revalidateAll() {
  revalidatePath("/connections");
  revalidatePath("/settings");
  revalidatePath("/calendar");
}

function encryptionError() {
  return {
    ok: false as const,
    message:
      "Server encryption is not configured. Set CREDENTIALS_ENCRYPTION_KEY on the host before connecting channels.",
  };
}

export async function connectBlueskyAction(input: { handle: string; appPassword: string }) {
  const ctx = await requireWorkspace();
  if (!encryptionReady()) return encryptionError();
  const handle = input.handle.trim().replace(/^@/, "");
  const password = input.appPassword.trim();
  if (!handle || !password) return { ok: false, message: "Handle and app password are required." };

  try {
    const agent = new BskyAgent({ service: "https://bsky.social" });
    const res = await agent.login({ identifier: handle, password });
    const resolvedHandle = agent.session?.handle ?? handle;
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "bluesky",
      status: "connected",
      secret: { handle, app_password: password },
      meta: { handle: resolvedHandle, did: res.data.did },
      displayName: resolvedHandle,
      externalId: res.data.did,
    });
    await logAudit({
      workspaceId: ctx.workspaceId,
      actor: "user",
      action: "connection.connected",
      target: "bluesky",
      meta: { handle: resolvedHandle },
    });
    revalidateAll();
    return { ok: true, message: `Connected ${resolvedHandle}. Credentials encrypted at rest.` };
  } catch (e: any) {
    const message = String(e?.message ?? e).slice(0, 180);
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "bluesky",
      status: "error",
      meta: { handle },
      displayName: handle,
      error: message,
    });
    revalidateAll();
    return { ok: false, message: `Bluesky login failed: ${message}` };
  }
}

export async function connectGmailAction(input: { user: string; appPassword: string }) {
  const ctx = await requireWorkspace();
  if (!encryptionReady()) return encryptionError();
  const user = input.user.trim();
  const password = input.appPassword.replace(/\s+/g, "");
  if (!user || !password) return { ok: false, message: "Gmail address and app password are required." };

  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass: password } });
    await transport.verify();
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "gmail",
      status: "connected",
      secret: { user, app_password: password },
      meta: { user },
      displayName: user,
    });
    await logAudit({
      workspaceId: ctx.workspaceId,
      actor: "user",
      action: "connection.connected",
      target: "gmail",
      meta: { user },
    });
    revalidateAll();
    return { ok: true, message: `Gmail connected for ${user}. Credentials encrypted at rest.` };
  } catch (e: any) {
    const message = String(e?.message ?? e).slice(0, 180);
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "gmail",
      status: "error",
      meta: { user },
      displayName: user,
      error: message,
    });
    revalidateAll();
    return { ok: false, message: `Gmail check failed: ${message}` };
  }
}

export async function connectLinkedInAction(input: { accessToken: string }) {
  const ctx = await requireWorkspace();
  if (!encryptionReady()) return encryptionError();
  const token = input.accessToken.trim().replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false, message: "A LinkedIn access token is required." };

  try {
    const res = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`userinfo ${res.status}: ${(await res.text()).slice(0, 140)}`);
    const info: any = await res.json();
    if (!info?.sub) throw new Error("Token is missing the openid profile scope (no subject).");
    const name = info.name ?? "LinkedIn member";
    const last4 = token.slice(-4);
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "linkedin",
      status: "connected",
      secret: { access_token: token, external_id: info.sub },
      meta: { name, sub: info.sub, hint: `token ${"•".repeat(6)}${last4}` },
      displayName: name,
      externalId: info.sub,
      scopes: ["openid", "profile", "w_member_social"],
    });
    await logAudit({
      workspaceId: ctx.workspaceId,
      actor: "user",
      action: "connection.connected",
      target: "linkedin",
      meta: { name },
    });
    revalidateAll();
    return { ok: true, message: `LinkedIn connected as ${name}. Token encrypted at rest.` };
  } catch (e: any) {
    const message = String(e?.message ?? e).slice(0, 180);
    await saveConnection({
      workspaceId: ctx.workspaceId,
      provider: "linkedin",
      status: "error",
      meta: { hint: `token ${"•".repeat(6)}${token.slice(-4)}` },
      error: message,
    });
    revalidateAll();
    return { ok: false, message: `LinkedIn token check failed: ${message}` };
  }
}

export async function disconnectAction(provider: string) {
  const ctx = await requireWorkspace();
  await removeConnection(ctx.workspaceId, provider);
  await logAudit({
    workspaceId: ctx.workspaceId,
    actor: "user",
    action: "connection.disconnected",
    target: provider,
  });
  revalidateAll();
  return { ok: true };
}
