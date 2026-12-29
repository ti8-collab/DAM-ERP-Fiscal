import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getUserById, type AppUser } from "@/lib/db";

const COOKIE_NAME = "dam_erp_session";
const SESSION_SECONDS = 60 * 60 * 8;
function sessionSecret() {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret) throw new Error("APP_SESSION_SECRET não configurado.");
  return secret;
}
function signature(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("hex");
}
export function createSessionToken(user: AppUser) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = Buffer.from(JSON.stringify({ id: user.id, exp: expiresAt, sv: user.sessionVersion })).toString("base64url");
  return payload + "." + signature(payload);
}
export function getSessionUser(request: NextRequest): AppUser | null {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const [payload, supplied] = token.split(".");
  if (!payload || !supplied) return null;
  try {
    const expected = Buffer.from(signature(payload), "hex");
    const actual = Buffer.from(supplied, "hex");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { id?: string; exp?: number; sv?: number };
    if (!data.id || !data.exp || data.exp <= Math.floor(Date.now() / 1000)) return null;
    const user = getUserById(data.id);
    if (!user || (data.sv ?? 0) !== user.sessionVersion) return null;
    return user;
  } catch { return null; }
}
export function isAuthorized(request: NextRequest) {
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(":", "");
  if (process.env.NODE_ENV === "production" && protocol !== "https") return false;
  return getSessionUser(request) !== null;
}
export function isAdmin(request: NextRequest) {
  return getSessionUser(request)?.accessLevel === "admin";
}
export function canManageUsers(request: NextRequest) {
  const level = getSessionUser(request)?.accessLevel;
  return level === "admin" || level === "supervisor";
}

// Reverse proxies (como o Railway) podem expor um host/protocolo público
// diferente do host interno usado pelo NextRequest.nextUrl.
export function hasValidOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  // Requisições de escrita devem vir de uma origem explícita e correspondente ao host público.
  if (!origin) return false;

  try {
    const parsedOrigin = new URL(origin);
    const production = process.env.NODE_ENV === "production";
    if (production ? parsedOrigin.protocol !== "https:" : !["https:", "http:"].includes(parsedOrigin.protocol)) return false;

    // Em produção atrás do Railway, compara a origem com o host público encaminhado.
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
    const requestHost = (forwardedHost || request.headers.get("host") || request.nextUrl.host).toLowerCase();
    if (parsedOrigin.host.toLowerCase() !== requestHost) return false;

    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
    return true;
  } catch {
    return false;
  }
}
export const sessionCookieName = COOKIE_NAME;
export const sessionDurationSeconds = SESSION_SECONDS;

export function canManageFreights(request: NextRequest) {
  const user = getSessionUser(request);
  return user?.accessLevel === "admin" || user?.accessLevel === "manager";
}
