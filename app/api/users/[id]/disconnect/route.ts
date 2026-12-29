import { NextRequest, NextResponse } from "next/server";
import { disconnectUserSessions, getUserRecord } from "@/lib/db";
import { canManageUsers, getSessionUser, hasValidOrigin, isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (!canManageUsers(request)) return NextResponse.json({ error: "Apenas administradores e supervisores podem desconectar sessões." }, { status: 403 });
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
  try {
    const { id } = await context.params;
    const target = getUserRecord(id);
    if (!target) return NextResponse.json({ error: "Usuário ativo não encontrado." }, { status: 404 });
    const actor = getSessionUser(request);
    if (actor?.id === id) return NextResponse.json({ error: "Use Sair para encerrar sua própria sessão." }, { status: 409 });
    if (target.username.toLowerCase() === "douglas") return NextResponse.json({ error: "A conta Super Admin Pro Max está protegida." }, { status: 403 });
    if (!isAdmin(request) && (target.access_level === "admin" || target.access_level === "supervisor")) {
      return NextResponse.json({ error: "Supervisores não podem desconectar contas administrativas." }, { status: 403 });
    }
    disconnectUserSessions(id);
    return NextResponse.json({ ok: true, message: "Todas as sessões desse usuário foram encerradas. Ele precisará entrar novamente." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível desconectar o usuário." }, { status: 400 });
  }
}
