import { NextRequest, NextResponse } from "next/server";
import { createUser, listUsers } from "@/lib/db";
import { canManageUsers, getSessionUser, hasValidOrigin, isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!canManageUsers(request)) return NextResponse.json({ error: "Apenas administradores e supervisores podem consultar os usuários." }, { status: 403 });
  const currentUser = getSessionUser(request);
  return NextResponse.json({ users: listUsers(), currentUser: currentUser ? { accessLevel: currentUser.accessLevel } : null }, { headers: { "Cache-Control": "no-store, private" } });
}

export async function POST(request: NextRequest) {
  if (!canManageUsers(request)) return NextResponse.json({ error: "Apenas administradores e supervisores podem cadastrar usuários." }, { status: 403 });
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  try {
    const body = await request.json();
    const accessLevel = String(body?.accessLevel ?? "reader") as "admin" | "supervisor" | "manager" | "reader";
    if (!isAdmin(request) && (accessLevel === "admin" || accessLevel === "supervisor")) {
      return NextResponse.json({ error: "Supervisores só podem cadastrar Gestores de fretes e usuários de Consulta." }, { status: 403 });
    }
    const user = createUser({ username: String(body?.username ?? ""), displayName: String(body?.displayName ?? ""), password: String(body?.password ?? ""), accessLevel, allowPasswordChange: body?.allowPasswordChange !== false });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error && error.message.includes("UNIQUE") ? "Este nome de usuário já está em uso." : error instanceof Error ? error.message : "Não foi possível cadastrar o usuário.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
