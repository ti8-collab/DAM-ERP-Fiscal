import ExcelJS from "@andreeewill/exceljs";
import { Readable } from "node:stream";
import type { Freight, FreightStatus } from "@/lib/db";

const statuses: FreightStatus[] = ["Pendente", "Em análise", "Aprovado", "Reprovado"];
const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

function getCell(row: Record<string, unknown>, names: string[]) {
  const key = Object.keys(row).find(candidate => names.includes(normalize(candidate)));
  return key ? row[key] : "";
}

function stringValue(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === "object") {
    const object = value as { text?: unknown; result?: unknown; richText?: { text: string }[] };
    if (object.result !== undefined) return String(object.result ?? "");
    if (object.text !== undefined) return String(object.text ?? "");
    if (Array.isArray(object.richText)) return object.richText.map(part => part.text).join("");
  }
  return String(value ?? "").trim();
}

function dateValue(value: unknown): string {
  if (typeof value === "number") {
    const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  }
  const raw = stringValue(value);
  const br = raw.match(/^([0-9]{1,2})[./-]([0-9]{1,2})[./-]([0-9]{4})$/);
  return br ? `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}` : raw;
}

function numberValue(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = stringValue(value).replace(/[^0-9,.-]/g, "");
  const normalized = raw.includes(",") ? raw.replace(/[.]/g, "").replace(",", ".") : raw;
  const result = Number(normalized);
  return Number.isFinite(result) ? result : Number.NaN;
}

export async function parseFreightSpreadsheet(file: File): Promise<Freight[]> {
  if (file.size > 15 * 1024 * 1024) throw new Error("O arquivo excede o limite de 15 MB.");
  const extension = file.name.toLowerCase().split(".").pop();
  if (!["xlsx", "csv"].includes(extension ?? "")) throw new Error("Formato não permitido. Envie .xlsx ou .csv.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = new ExcelJS.Workbook();
  let worksheet: ExcelJS.Worksheet | undefined;

  if (extension === "csv") {
    worksheet = await workbook.csv.read(Readable.from([buffer]), { dateFormats: ["DD/MM/YYYY", "YYYY-MM-DD"] });
  } else {
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    worksheet = workbook.worksheets[0];
  }

  if (!worksheet || worksheet.rowCount < 2) throw new Error("A planilha está vazia ou não possui linhas de dados.");
  if (worksheet.rowCount > 10001) throw new Error("A planilha ultrapassa o limite de 10.000 registros.");
  const headerRow = worksheet.getRow(1);
  const headers = headerRow.values as unknown[];
  const rows: Record<string, unknown>[] = [];

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const record: Record<string, unknown> = {};
    for (let column = 1; column < headers.length; column++) {
      const header = stringValue(headers[column]);
      if (header) record[header] = row.getCell(column).value;
    }
    rows.push(record);
  }

  return rows.map((row, index) => {
    const rawStatus = stringValue(getCell(row, ["status", "situacao"]));
    const matchedStatus = rawStatus ? statuses.find(item => normalize(item) === normalize(rawStatus)) : undefined;
    if (rawStatus && !matchedStatus) throw new Error(`Linha ${index + 2}: status desconhecido (“${rawStatus}”). Use Pendente, Em análise, Aprovado ou Reprovado.`);
    const status = matchedStatus ?? "";
    const solicitacao = stringValue(getCell(row, ["solicitacao", "numerosolicitacao", "pedido"]));
    const rawValue = getCell(row, ["valor", "valordofrete"]);
    const valor = numberValue(rawValue);
    if (stringValue(rawValue) && (!Number.isFinite(valor) || valor < 0)) throw new Error(`Linha ${index + 2}: valor inválido. Confira o valor do frete.`);
    if (!solicitacao) return null;
    return {
      solicitacao,
      transportadora: stringValue(getCell(row, ["transportadora", "fornecedor"])),
      origem: stringValue(getCell(row, ["origem", "localorigem"])),
      destino: stringValue(getCell(row, ["destino", "localdestino"])),
      valor: Number.isFinite(valor) ? valor : 0,
      dataSolicitacao: dateValue(getCell(row, ["datasolicitacao", "data"])),
      responsavel: stringValue(getCell(row, ["responsavel", "solicitante"])),
      status: status as FreightStatus,
      dataAtualizacao: dateValue(getCell(row, ["dataatualizacao", "atualizacao"])) || new Date().toISOString().slice(0, 10),
      observacoes: stringValue(getCell(row, ["observacoes", "observacao"])),
    } satisfies Freight;
  }).filter((row): row is Freight => row !== null && Boolean(row.transportadora || row.origem || row.destino)).slice(0, 10000);
}
