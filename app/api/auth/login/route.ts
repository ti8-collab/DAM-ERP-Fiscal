import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  hasValidOrigin,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/auth";
import { beginExclusiveUserSession, findUserByUsername, verifyUserPassword, loginLockState, recordFailedLogin, clearLoginFailures } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Origem da requisição não autorizada." },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");

    if (!username || !password || username.length > 80 || password.length > 128) {
      return NextResponse.json(
        { error: "Informe usuário e senha válidos." },
        { status: 400 },
      );
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
    const attemptKey = `${ip}:${username.toLowerCase()}`;
    const lock = loginLockState(attemptKey);
    if (lock.blocked) return NextResponse.json({ error: "Muitas tentativas. Aguarde 15 minutos antes de tentar novamente." }, { status: 429, headers: { "Retry-After": String(lock.retryAfter) } });

    const user = findUserByUsername(username);
    if (!user || !verifyUserPassword(password, user.passwordHash)) {
      recordFailedLogin(attemptKey);
      return NextResponse.json(
        { error: "Usuário ou senha inválidos." },
        { status: 401 },
      );
    }

    const sessionUser = beginExclusiveUserSession(user.id);
    if (!sessionUser) return NextResponse.json({ error: "Esta conta não está mais ativa." }, { status: 401 });
    clearLoginFailures(attemptKey);
    const response = NextResponse.json({
      ok: true,
      user: {
        username: user.username,
        displayName: user.displayName,
        role: user.role,
      },
    });

    response.cookies.set({
      name: sessionCookieName,
      value: createSessionToken(sessionUser),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: sessionDurationSeconds,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login:", error);
    return NextResponse.json(
      { error: "Não foi possível validar o acesso." },
      { status: 500 },
    );
  }
}
