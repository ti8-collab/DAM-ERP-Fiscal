import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createFreightRequest, listFreights, upsertFreights, updateFreightStatus, type FreightStatus } from "@/lib/db";
import { canManageFreights, getSessionUser, hasValidOrigin, isAuthorized } from "@/lib/auth";
import { parseFreightSpreadsheet } from "@/lib/spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  try {
    const records = listFreights();
    return NextResponse.json({ value: records, Count: records.length }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    console.error("GET /api/fretes:", error);
    return NextResponse.json({ error: "Não foi possível consultar os fretes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  try {
    if (request.headers.get("content-type")?.includes("application/json")) {
      const user = getSessionUser(request);
      if (!user) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
      const body = await request.json();
      const transportadora = String(body?.transportadora ?? "").trim();
      const origem = String(body?.origem ?? "").trim();
      const destino = String(body?.destino ?? "").trim();
      const valor = Number(body?.valor);
      const observacoes = String(body?.observacoes ?? "").trim();
      if (!transportadora || !origem || !destino || !Number.isFinite(valor) || valor <= 0) return NextResponse.json({ error: "Preencha transportadora, origem, destino e um valor válido." }, { status: 400 });
      if (transportadora.length > 160 || origem.length > 160 || destino.length > 160 || observacoes.length > 2000) return NextResponse.json({ error: "Um dos campos ultrapassou o limite permitido." }, { status: 400 });
      const solicitacao = "SOL-" + new Date().getFullYear() + "-" + randomUUID().slice(0, 8).toUpperCase();
      const today = new Date().toISOString().slice(0, 10);
      const record = createFreightRequest({ solicitacao, transportadora, origem, destino, valor, dataSolicitacao: today, responsavel: user.displayName, observacoes, requesterUserId: user.id });
      return NextResponse.json({ record }, { status: 201 });
    }
    if (!canManageFreights(request)) return NextResponse.json({ error: "Seu nível de acesso não permite importar planilhas." }, { status: 403 });
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Selecione uma planilha para importar." }, { status: 400 });
    }
    const imported = await parseFreightSpreadsheet(file);
    if (!imported.length) {
      return NextResponse.json({ error: "Nenhuma linha válida foi encontrada. Confira a coluna Solicitação e os dados da planilha." }, { status: 400 });
    }
    const result = upsertFreights(imported);
    return NextResponse.json({ ...result, Count: result.records.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível importar os fretes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}


export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!canManageFreights(request)) return NextResponse.json({ error: "Seu nível de acesso não permite alterar os fretes." }, { status: 403 });
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const solicitacao = String(body?.solicitacao ?? "").trim();
    const status = String(body?.status ?? "") as FreightStatus;
    if (!solicitacao) return NextResponse.json({ error: "Solicitação não informada." }, { status: 400 });
    const actor = getSessionUser(request);
    if (!actor) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
    const record = updateFreightStatus(solicitacao, status, actor);
    if (!record) return NextResponse.json({ error: "Solicitação não encontrada." }, { status: 404 });
    return NextResponse.json({ record });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível atualizar o status.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
