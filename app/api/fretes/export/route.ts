import ExcelJS from "@andreeewill/exceljs";
import { NextRequest, NextResponse } from "next/server";
import { hasValidOrigin, isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";

const safeSpreadsheetText = (value: unknown, max = 500) => {
  const text = String(value ?? "").slice(0, max);
  // Evita que conteúdo importado seja interpretado como fórmula pelo Excel.
  return /^[\\s\\u0000-\\u001f]*[=+@-]/.test(text) ? "'" + text : text;
};

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (!Array.isArray(body?.value) || body.value.length > 10000) {
      return NextResponse.json({ error: "Lista de exportação inválida." }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "WEBLER | CENTRAL DE OPERAÇÕES";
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
        solicitacao: safeSpreadsheetText(item?.solicitacao, 120),
        transportadora: safeSpreadsheetText(item?.transportadora, 500),
        origem: safeSpreadsheetText(item?.origem, 500),
        destino: safeSpreadsheetText(item?.destino, 500),
        valor: Number.isFinite(Number(item?.valor)) ? Number(item.valor) : 0,
        dataSolicitacao: safeSpreadsheetText(item?.dataSolicitacao, 30),
        responsavel: safeSpreadsheetText(item?.responsavel, 500),
        status: safeSpreadsheetText(item?.status, 30),
        dataAtualizacao: safeSpreadsheetText(item?.dataAtualizacao, 30),
        observacoes: safeSpreadsheetText(item?.observacoes, 2000),
      });
    }
    sheet.getRow(1).font = { bold: true, color: { argb: "FFD4AF37" } };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="WEBLER_Acompanhamento_Fretes.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("POST /api/fretes/export:", error);
    return NextResponse.json({ error: "Não foi possível gerar a planilha." }, { status: 400 });
  }
}
