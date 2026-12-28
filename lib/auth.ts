import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const COOKIE_NAME = "dam_erp_session";
const SESSION_SECONDS = 60 * 60 * 8;

function signature(expiresAt: string) {
  const secret = process.env.APP_PASSWORD || "development-only-secret";
  return createHmac("sha256", secret).update(`dam-erp-session:${expiresAt}`).digest("hex");
}

export function createSessionToken() {
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${expiresAt}.${signature(expiresAt)}`;
}

export function hasValidSession(request: NextRequest): boolean {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return false;
  const [expiresAt, supplied] = token.split(".");
  if (!expiresAt || !supplied || !/^\d+$/.test(expiresAt)) return false;
  if (Number(expiresAt) <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(expiresAt);
  const left = Buffer.from(supplied, "hex");
  const right = Buffer.from(expected, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isAuthorized(request: NextRequest): boolean {
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(":", "");
  if (process.env.NODE_ENV === "production" && protocol !== "https") return false;
  if (!process.env.APP_USER || !process.env.APP_PASSWORD) return process.env.NODE_ENV !== "production";
  return hasValidSession(request);
}

export const sessionCookieName = COOKIE_NAME;
export const sessionDurationSeconds = SESSION_SECONDS;
