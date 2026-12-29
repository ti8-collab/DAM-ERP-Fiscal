import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasValidOrigin, sessionCookieName } from "@/lib/auth";
import { revokeUserSession } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }

  const user = getSessionUser(request);
  if (user) revokeUserSession(user.id);

  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set({
    name: sessionCookieName,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
