import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, sessionCookieName, sessionDurationSeconds } from "@/lib/auth";
import { findUserByUsername, verifyUserPassword } from "@/lib/db";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  const requestHost = forwardedHost || request.headers.get("host") || request.nextUrl.host;
  if (origin) {
    try {
      if (new URL(origin).host !== requestHost) {
        return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Origem da requisição inválida." }, { status: 403 });
    }
  }
  try {
    const body = await request.json();
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");
    if (!username || !password || username.length > 80 || password.length > 128) return NextResponse.json({ error: "Informe usuário e senha válidos." }, { status: 400 });
    const user = findUserByUsername(username);
    if (!user || !verifyUserPassword(password, user.passwordHash)) return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
    const response = NextResponse.json({ ok: true, user: { username: user.username, displayName: user.displayName, role: user.role } });
    response.cookies.set({ name: sessionCookieName, value: createSessionToken(user), httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: sessionDurationSeconds });
    return response;
  } catch (error) {
    console.error("POST /api/auth/login:", error);
    return NextResponse.json({ error: "Não foi possível validar o acesso." }, { status: 500 });
  }
}
