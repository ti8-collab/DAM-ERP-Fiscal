import { NextRequest, NextResponse } from "next/server";
import { listFreightAudit } from "@/lib/db";
import { canManageUsers, hasValidOrigin, isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!canManageUsers(request)) return NextResponse.json({ error: "Apenas administradores e supervisores podem consultar a auditoria." }, { status: 403 });
  const solicitacao = request.nextUrl.searchParams.get("solicitacao")?.trim();
  if (solicitacao && solicitacao.length > 120) return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  return NextResponse.json({ events: listFreightAudit(solicitacao || undefined) }, { headers: { "Cache-Control": "no-store, private" } });
}

export async function POST(request: NextRequest) {
  return NextResponse.json({ error: "A auditoria é somente leitura." }, { status: 405, headers: { Allow: "GET" } });
}
