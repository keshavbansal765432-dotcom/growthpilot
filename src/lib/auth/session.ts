import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { one, query } from "@/lib/db/client";
import { id } from "@/lib/utils/ids";

const COOKIE = "gp_session";
const DEV_SECRET = "growthpilot-dev-secret-change-me";
const PLACEHOLDER_SECRETS = new Set(["change-me", "change-me-to-a-long-random-string", "changeme"]);

function sessionSecret(): string {
  const value = process.env.AUTH_SECRET?.trim();
  if (value && !(process.env.NODE_ENV === "production" && PLACEHOLDER_SECRETS.has(value.toLowerCase()))) {
    return value;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be a long random value in production (openssl rand -base64 48).");
  }
  return DEV_SECRET;
}

const SECRET = sessionSecret();
const MAX_AGE = 60 * 60 * 24 * 30;

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

function sign(payload: string) {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export async function setSession(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${exp}`;
  const value = `${payload}.${sign(payload)}`;
  const jar = await cookies();
  jar.set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSessionUserId(): Promise<string | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const [userId, exp, sig] = raw.split(".");
  if (!userId || !exp || !sig) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  if (!safeEqual(sign(`${userId}.${exp}`), sig)) return null;
  return userId;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return one<SessionUser>("SELECT id, email, name, image FROM users WHERE id = $1", [userId]);
}

export async function upsertUser(email: string, name?: string | null, image?: string | null): Promise<SessionUser> {
  const existing = await one<SessionUser>("SELECT id, email, name, image FROM users WHERE email = $1", [email]);
  if (existing) {
    if ((name && name !== existing.name) || (image && image !== existing.image)) {
      await query("UPDATE users SET name = COALESCE($2,name), image = COALESCE($3,image) WHERE id=$1", [
        existing.id,
        name ?? null,
        image ?? null,
      ]);
    }
    return { ...existing, name: name ?? existing.name, image: image ?? existing.image };
  }
  const userId = id("user");
  await query("INSERT INTO users (id, email, name, image) VALUES ($1,$2,$3,$4)", [
    userId,
    email,
    name ?? null,
    image ?? null,
  ]);
  return { id: userId, email, name: name ?? null, image: image ?? null };
}
