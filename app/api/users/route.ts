import { NextRequest, NextResponse } from "next/server";
import { createUser, listUsers } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Apenas administradores podem consultar os usuários." }, { status: 403 });
  return NextResponse.json({ users: listUsers() });
}
export async function POST(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Apenas administradores podem cadastrar usuários." }, { status: 403 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  try {
    const body = await request.json();
    const user = createUser({ username: String(body?.username ?? ""), displayName: String(body?.displayName ?? ""), password: String(body?.password ?? ""), accessLevel: String(body?.accessLevel ?? "reader") as "manager" | "reader", allowPasswordChange: body?.allowPasswordChange !== false });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error && error.message.includes("UNIQUE") ? "Este nome de usuário já está em uso." : error instanceof Error ? error.message : "Não foi possível cadastrar o usuário.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
