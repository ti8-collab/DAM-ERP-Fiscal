import ExcelJS from "@andreeewill/exceljs";
import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (!Array.isArray(body?.value) || body.value.length > 10000) {
      return NextResponse.json({ error: "Lista de exportação inválida." }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "DΛM ERP Fiscal";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("Acompanhamento de Fretes");
    sheet.columns = [
      { header: "Solicitação", key: "solicitacao", width: 22 },
      { header: "Transportadora", key: "transportadora", width: 30 },
      { header: "Origem", key: "origem", width: 24 },
      { header: "Destino", key: "destino", width: 24 },
      { header: "Valor", key: "valor", width: 16, style: { numFmt: '"R$" #,##0.00' } },
      { header: "Data da Solicitação", key: "dataSolicitacao", width: 20 },
      { header: "Responsável", key: "responsavel", width: 24 },
      { header: "Status", key: "status", width: 18 },
      { header: "Data da Atualização", key: "dataAtualizacao", width: 20 },
      { header: "Observações", key: "observacoes", width: 42 },
    ];
    for (const item of body.value) {
      sheet.addRow({
        solicitacao: String(item?.solicitacao ?? "").slice(0, 120),
        transportadora: String(item?.transportadora ?? "").slice(0, 500),
        origem: String(item?.origem ?? "").slice(0, 500),
        destino: String(item?.destino ?? "").slice(0, 500),
        valor: Number.isFinite(Number(item?.valor)) ? Number(item.valor) : 0,
        dataSolicitacao: String(item?.dataSolicitacao ?? "").slice(0, 30),
        responsavel: String(item?.responsavel ?? "").slice(0, 500),
        status: String(item?.status ?? "").slice(0, 30),
        dataAtualizacao: String(item?.dataAtualizacao ?? "").slice(0, 30),
        observacoes: String(item?.observacoes ?? "").slice(0, 2000),
      });
    }
    sheet.getRow(1).font = { bold: true, color: { argb: "FFD4AF37" } };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="DAM_Acompanhamento_Fretes.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("POST /api/fretes/export:", error);
    return NextResponse.json({ error: "Não foi possível gerar a planilha." }, { status: 400 });
  }
}
