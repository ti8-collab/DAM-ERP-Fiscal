import type { NextRequest } from "next/server";

export function isAuthorized(request: NextRequest): boolean {
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(":", "");
  if (process.env.NODE_ENV === "production" && protocol !== "https") return false;
  const username = process.env.APP_USER;
  const password = process.env.APP_PASSWORD;
  if (!username || !password) return process.env.NODE_ENV !== "production";

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Basic ")) return false;
  try {
    const decoded = Buffer.from(authorization.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    return separator > 0 &&
      decoded.slice(0, separator) === username &&
      decoded.slice(separator + 1) === password;
  } catch {
    return false;
  }
}
