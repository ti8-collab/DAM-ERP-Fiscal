import "server-only";
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const configuredPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "fretes.sqlite");
fs.mkdirSync(path.dirname(configuredPath), { recursive: true });

const globalForDb = globalThis as typeof globalThis & { freightDb?: Database.Database };
const db = globalForDb.freightDb ?? new Database(configuredPath);
if (process.env.NODE_ENV !== "production") globalForDb.freightDb = db;

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS freights (
    solicitacao TEXT PRIMARY KEY,
    transportadora TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL DEFAULT '',
    destino TEXT NOT NULL DEFAULT '',
    valor REAL NOT NULL DEFAULT 0,
    dataSolicitacao TEXT NOT NULL DEFAULT '',
    responsavel TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pendente',
    dataAtualizacao TEXT NOT NULL DEFAULT '',
    observacoes TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

export type FreightStatus = "Pendente" | "Em análise" | "Aprovado" | "Reprovado";
export type Freight = {
  solicitacao: string;
  transportadora: string;
  origem: string;
  destino: string;
  valor: number;
  dataSolicitacao: string;
  responsavel: string;
  status: FreightStatus;
  dataAtualizacao: string;
  observacoes: string;
};

const allowedStatuses: FreightStatus[] = ["Pendente", "Em análise", "Aprovado", "Reprovado"];
const upsert = db.prepare(`
  INSERT INTO freights (solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes, updatedAt)
  VALUES (@solicitacao, @transportadora, @origem, @destino, @valor, @dataSolicitacao, @responsavel, @status, @dataAtualizacao, @observacoes, CURRENT_TIMESTAMP)
  ON CONFLICT(solicitacao) DO UPDATE SET
    transportadora=excluded.transportadora, origem=excluded.origem, destino=excluded.destino,
    valor=excluded.valor, dataSolicitacao=excluded.dataSolicitacao, responsavel=excluded.responsavel,
    status=excluded.status, dataAtualizacao=excluded.dataAtualizacao, observacoes=excluded.observacoes,
    updatedAt=CURRENT_TIMESTAMP
`);

export function listFreights(): Freight[] {
  return db.prepare(`SELECT solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes FROM freights ORDER BY dataSolicitacao DESC, solicitacao ASC`).all() as Freight[];
}

export function upsertFreights(input: unknown): { imported: number; records: Freight[] } {
  if (!Array.isArray(input)) throw new Error("O corpo deve conter uma lista de fretes.");
  if (input.length > 10000) throw new Error("O limite por importação é de 10.000 registros.");
  const normalized: Freight[] = input.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`Registro ${index + 1} inválido.`);
    const row = item as Record<string, unknown>;
    const solicitacao = String(row.solicitacao ?? "").trim().slice(0, 120);
    if (!solicitacao) throw new Error(`Registro ${index + 1}: solicitação é obrigatória.`);
    const rawStatus = String(row.status ?? "").trim();
    if (rawStatus && !allowedStatuses.includes(rawStatus as FreightStatus)) throw new Error(`Registro ${index + 1}: status inválido.`);
    const existing = db.prepare("SELECT status FROM freights WHERE solicitacao = ?").get(solicitacao) as { status: FreightStatus } | undefined;
    const status = (rawStatus || existing?.status || "Pendente") as FreightStatus;
    const valor = Number(row.valor ?? 0);
    if (!Number.isFinite(valor) || valor < 0) throw new Error(`Registro ${index + 1}: valor inválido.`);
    const str = (key: string, max = 500) => String(row[key] ?? "").trim().slice(0, max);
    return {
      solicitacao, transportadora: str("transportadora"), origem: str("origem"), destino: str("destino"),
      valor, dataSolicitacao: str("dataSolicitacao", 30), responsavel: str("responsavel"),
      status, dataAtualizacao: str("dataAtualizacao", 30), observacoes: str("observacoes", 2000),
    };
  });
  const saveAll = db.transaction((rows: Freight[]) => rows.forEach(row => upsert.run(row)));
  saveAll(normalized);
  return { imported: normalized.length, records: listFreights() };
}


export function updateFreightStatus(solicitacao: string, status: FreightStatus): Freight | undefined {
  if (!allowedStatuses.includes(status)) throw new Error("Status inválido.");
  db.prepare("UPDATE freights SET status = ?, dataAtualizacao = ?, updatedAt = CURRENT_TIMESTAMP WHERE solicitacao = ?")
    .run(status, new Date().toISOString().slice(0, 10), solicitacao);
  return db.prepare("SELECT solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes FROM freights WHERE solicitacao = ?")
    .get(solicitacao) as Freight | undefined;
}
