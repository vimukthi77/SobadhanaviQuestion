import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "exam_admin";
const SESSION_MS = 8 * 60 * 60 * 1000;

function secret() {
  return process.env.SESSION_SECRET || "exam-portal-dev-secret";
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function checkAdminCredentials(username: string, password: string) {
  const u = process.env.ADMIN_USERNAME || "admin";
  const p = process.env.ADMIN_PASSWORD || "admin@1234";
  const a = crypto.createHash("sha256").update(`${username}\n${password}`).digest();
  const b = crypto.createHash("sha256").update(`${u}\n${p}`).digest();
  return crypto.timingSafeEqual(a, b);
}

export function createAdminToken(username: string) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + SESSION_MS })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  if (expected.length !== sig.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value);
}

export async function setAdminSession(username: string) {
  const store = await cookies();
  store.set(ADMIN_COOKIE, createAdminToken(username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}
