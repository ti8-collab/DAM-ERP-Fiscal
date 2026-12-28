import { NextRequest, NextResponse } from "next/server";
import { listFreights, upsertFreights, updateFreightStatus, type FreightStatus } from "@/lib/db";
import { canManageFreights, isAuthorized } from "@/lib/auth";
import { parseFreightSpreadsheet } from "@/lib/spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  try {
    const records = listFreights();
    return NextResponse.json({ value: records, Count: records.length });
  } catch (error) {
    console.error("GET /api/fretes:", error);
    return NextResponse.json({ error: "Não foi possível consultar os fretes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!canManageFreights(request)) return NextResponse.json({ error: "Seu nível de acesso permite apenas consultar os fretes." }, { status: 403 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  try {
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
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const solicitacao = String(body?.solicitacao ?? "").trim();
    const status = String(body?.status ?? "") as FreightStatus;
    if (!solicitacao) return NextResponse.json({ error: "Solicitação não informada." }, { status: 400 });
    const record = updateFreightStatus(solicitacao, status);
    if (!record) return NextResponse.json({ error: "Solicitação não encontrada." }, { status: 404 });
    return NextResponse.json({ record });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível atualizar o status.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
