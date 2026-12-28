import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, sessionCookieName, sessionDurationSeconds } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  const username = process.env.APP_USER;
  const password = process.env.APP_PASSWORD;
  if (!username || !password) {
    return NextResponse.json({ error: "O acesso ainda não foi configurado no servidor." }, { status: 503 });
  }
  try {
    const body = await request.json();
    if (body?.username !== username || body?.password !== password) {
      return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      name: sessionCookieName,
      value: createSessionToken(),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: sessionDurationSeconds,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Não foi possível validar o acesso." }, { status: 400 });
  }
}
