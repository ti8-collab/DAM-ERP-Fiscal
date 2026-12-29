import { NextRequest, NextResponse } from "next/server";
import { getUserRecordAnyStatus, reactivateUser } from "@/lib/db";
import { canManageUsers, getSessionUser, hasValidOrigin, isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (!canManageUsers(request)) return NextResponse.json({ error: "Apenas administradores e supervisores podem reativar contas." }, { status: 403 });
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
  try {
    const { id } = await context.params;
    const target = getUserRecordAnyStatus(id);
    if (!target) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    const actor = getSessionUser(request);
    if (!isAdmin(request) && (target.access_level === "admin" || target.access_level === "supervisor")) {
      return NextResponse.json({ error: "Supervisores não podem reativar contas administrativas." }, { status: 403 });
    }
    if (target.active === 1) return NextResponse.json({ error: "Esta conta já está ativa." }, { status: 409 });
    if (actor?.id === id) return NextResponse.json({ error: "Sua própria conta não pode ser reativada enquanto você está conectado." }, { status: 409 });
    reactivateUser(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível reativar a conta." }, { status: 400 });
  }
}
