import "server-only";
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const configuredPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "fretes.sqlite");
fs.mkdirSync(path.dirname(configuredPath), { recursive: true });

const globalForDb = globalThis as typeof globalThis & { freightDb?: Database.Database };
const db = globalForDb.freightDb ?? new Database(configuredPath);
if (process.env.NODE_ENV !== "production") globalForDb.freightDb = db;

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`CREATE TABLE IF NOT EXISTS login_attempts (attempt_key TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, window_started INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0);`);
export function loginLockState(key: string) {
 const row=db.prepare("SELECT failures,window_started,locked_until FROM login_attempts WHERE attempt_key=?").get(key) as {failures:number;window_started:number;locked_until:number}|undefined;
 const now=Date.now(); if(!row)return {blocked:false,retryAfter:0};
 if(row.locked_until>now)return {blocked:true,retryAfter:Math.ceil((row.locked_until-now)/1000)};
 if(now-row.window_started>900000){db.prepare("DELETE FROM login_attempts WHERE attempt_key=?").run(key);}
 return {blocked:false,retryAfter:0};
}
export function recordFailedLogin(key:string) {
 const now=Date.now(); const row=db.prepare("SELECT failures,window_started FROM login_attempts WHERE attempt_key=?").get(key) as {failures:number;window_started:number}|undefined;
 if(!row||now-row.window_started>900000){db.prepare("INSERT INTO login_attempts(attempt_key,failures,window_started,locked_until) VALUES(?,1,?,0) ON CONFLICT(attempt_key) DO UPDATE SET failures=1,window_started=excluded.window_started,locked_until=0").run(key,now);return;}
 const failures=row.failures+1; db.prepare("UPDATE login_attempts SET failures=?,locked_until=? WHERE attempt_key=?").run(failures,failures>=5?now+900000:0,key);
}
export function clearLoginFailures(key:string){db.prepare("DELETE FROM login_attempts WHERE attempt_key=?").run(key);}

db.exec(`
  CREATE TABLE IF NOT EXISTS freights (
    solicitacao TEXT PRIMARY KEY, transportadora TEXT NOT NULL DEFAULT '', origem TEXT NOT NULL DEFAULT '',
    destino TEXT NOT NULL DEFAULT '', valor REAL NOT NULL DEFAULT 0, dataSolicitacao TEXT NOT NULL DEFAULT '',
    responsavel TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Pendente',
    dataAtualizacao TEXT NOT NULL DEFAULT '', observacoes TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS admin_recovery_once (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
    active INTEGER NOT NULL DEFAULT 1,
    allow_password_change INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

export type AppRole = "admin" | "user";
export type AccessLevel = "admin" | "supervisor" | "manager" | "reader";
export type AppUser = { id: string; username: string; displayName: string; role: AppRole; accessLevel: AccessLevel; active: boolean; allowPasswordChange: boolean; sessionVersion: number };
type UserRow = { id: string; username: string; display_name: string; password_hash: string; role: AppRole; access_level?: AccessLevel; active: number; allow_password_change?: number; session_version?: number };
try { db.exec("ALTER TABLE users ADD COLUMN access_level TEXT NOT NULL DEFAULT 'reader' CHECK(access_level IN ('admin','manager','reader'))"); } catch {}
try { db.exec("ALTER TABLE users ADD COLUMN allow_password_change INTEGER NOT NULL DEFAULT 1"); } catch {}
try { db.exec("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0"); } catch {}
// Migra bancos antigos cujo CHECK ainda não aceitava o novo nível Supervisor.
const usersTableSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get() as {sql:string}|undefined)?.sql || "";
if (usersTableSql.includes("CHECK(access_level IN ('admin','manager','reader'))")) {
  db.exec(`
    BEGIN;
    CREATE TABLE users_new (
      id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
      active INTEGER NOT NULL DEFAULT 1,
      allow_password_change INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      access_level TEXT NOT NULL DEFAULT 'reader',
      session_version INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO users_new (id, username, display_name, password_hash, role, active, allow_password_change, created_at, access_level, session_version)
      SELECT id, username, display_name, password_hash, role, active, allow_password_change, created_at, access_level, session_version FROM users;
    DROP TABLE users;
    ALTER TABLE users_new RENAME TO users;
    COMMIT;
  `);
}
db.exec("UPDATE users SET access_level='admin' WHERE role='admin' AND access_level!='admin'");

function publicUser(row: UserRow): AppUser {
  return { id: row.id, username: row.username, displayName: row.display_name, role: row.role, accessLevel: row.access_level || (row.role === "admin" ? "admin" : "reader"), active: row.active === 1, allowPasswordChange: row.allow_password_change !== 0, sessionVersion: row.session_version ?? 0 };
}
function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function verifyUserPassword(password: string, encoded: string) {
  const [salt, hash] = encoded.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function beginExclusiveUserSession(id: string): AppUser | undefined {
  // Incremento atômico: qualquer login novo invalida imediatamente o token anterior.
  const result = db.prepare("UPDATE users SET session_version = session_version + 1 WHERE id = ? AND active = 1").run(id);
  if (result.changes !== 1) return undefined;
  return getUserById(id);
}
export function findUserByUsername(username: string) {
  const row = db.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE AND active = 1").get(username.trim()) as UserRow | undefined;
  return row ? { ...publicUser(row), passwordHash: row.password_hash } : undefined;
}
export function revokeUserSession(id: string) {
  db.prepare("UPDATE users SET session_version=session_version+1 WHERE id=? AND active=1").run(id);
}

export function disconnectUserSessions(id: string) {
  const target = db.prepare("SELECT username FROM users WHERE id=? AND active=1").get(id) as {username:string}|undefined;
  if (!target) throw new Error("Usuário ativo não encontrado.");
  if (target.username.toLowerCase() === "douglas") throw new Error("A conta principal está protegida contra desconexão remota.");
  db.prepare("UPDATE users SET session_version=session_version+1 WHERE id=?").run(id);
}
export function getUserById(id: string): AppUser | undefined {
  const row = db.prepare("SELECT * FROM users WHERE id = ? AND active = 1").get(id) as UserRow | undefined;
  return row ? publicUser(row) : undefined;
}
export function listUsers(): AppUser[] {
  return (db.prepare("SELECT * FROM users ORDER BY created_at ASC, username ASC").all() as UserRow[]).map(publicUser);
}

export function updateUser(input: { id: string; username: string; displayName: string; accessLevel: AccessLevel; password?: string; allowPasswordChange?: boolean }) {
  const current = db.prepare("SELECT username FROM users WHERE id=?").get(input.id) as {username:string}|undefined;
  if (!current) throw new Error("Usuário não encontrado.");
  const isProtectedAdmin = current.username.toLowerCase() === "douglas";
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  if (isProtectedAdmin && (username !== "douglas" || input.accessLevel !== "admin")) throw new Error("A conta principal douglas é protegida e deve permanecer como Administrador.");
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("O usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou sublinhado.");
  if (displayName.length < 3 || displayName.length > 80) throw new Error("Informe o nome completo (até 80 caracteres).");
  if (!["admin", "supervisor", "manager", "reader"].includes(input.accessLevel)) throw new Error("Nível de acesso inválido.");
  if (input.password !== undefined && (input.password.length < 12 || input.password.length > 128)) throw new Error("A senha deve ter entre 12 e 128 caracteres.");
  if (input.accessLevel === "admin") db.prepare("UPDATE users SET role='admin' WHERE id=?").run(input.id);
  else db.prepare("UPDATE users SET role='user' WHERE id=?").run(input.id);
  if (input.password) {
    db.prepare("UPDATE users SET username=?, display_name=?, access_level=?, password_hash=?, allow_password_change=?, session_version=session_version+1 WHERE id=?")
      .run(username, displayName, input.accessLevel, hashPassword(input.password), input.allowPasswordChange === false ? 0 : 1, input.id);
  } else {
    db.prepare("UPDATE users SET username=?, display_name=?, access_level=?, allow_password_change=? WHERE id=?")
      .run(username, displayName, input.accessLevel, input.allowPasswordChange === false ? 0 : 1, input.id);
  }
  return listUsers().find(user => user.id === input.id);
}
export function deactivateUser(id: string) {
  const target = db.prepare("SELECT username FROM users WHERE id=?").get(id) as {username:string}|undefined;
  if (target?.username.toLowerCase() === "douglas") throw new Error("A conta principal douglas é protegida contra desativação.");
  db.prepare("UPDATE users SET active=0, session_version=session_version+1 WHERE id=?").run(id);
}

export function reactivateUser(id: string) {
  const target = db.prepare("SELECT username FROM users WHERE id=?").get(id) as {username:string}|undefined;
  if (!target) throw new Error("Usuário não encontrado.");
  db.prepare("UPDATE users SET active=1, session_version=session_version+1 WHERE id=?").run(id);
}
export function getUserRecordAnyStatus(id: string) {
  return db.prepare("SELECT id, username, role, access_level, active FROM users WHERE id=?").get(id) as ({id:string;username:string;role:AppRole;access_level:AccessLevel;active:number}|undefined);
}
export function getUserRecord(id: string) {
  const row = db.prepare("SELECT id, username, role, access_level FROM users WHERE id=? AND active=1").get(id) as {id:string;username:string;role:AppRole;access_level:AccessLevel}|undefined;
  return row;
}
export function countActiveAdmins() {
  return (db.prepare("SELECT COUNT(*) AS count FROM users WHERE active=1 AND access_level='admin'").get() as {count:number}).count;
}
export function createUser(input: { username: string; displayName: string; password: string; accessLevel?: AccessLevel; allowPasswordChange?: boolean }): AppUser {
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("O usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou sublinhado.");
  if (displayName.length < 3 || displayName.length > 80) throw new Error("Informe o nome completo (até 80 caracteres).");
  if (input.password.length < 12 || input.password.length > 128) throw new Error("A senha deve ter entre 12 e 128 caracteres.");
  const id = randomBytes(16).toString("hex");
  const accessLevel = input.accessLevel || "reader";
  if (!["admin", "supervisor", "manager", "reader"].includes(accessLevel)) throw new Error("Nível de acesso inválido para novo usuário.");
  db.prepare("INSERT INTO users (id, username, display_name, password_hash, role, access_level, allow_password_change) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(id, username, displayName, hashPassword(input.password), accessLevel === "admin" ? "admin" : "user", accessLevel, input.allowPasswordChange === false ? 0 : 1);
  return getUserById(id)!;
}
function bootstrapFirstAdmin() {
  const count = (db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number }).count;
  const username = process.env.INITIAL_ADMIN_USERNAME;
  const displayName = process.env.INITIAL_ADMIN_NAME;
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (count === 0 && username && displayName && password) {
    db.prepare("INSERT INTO users (id, username, display_name, password_hash, role) VALUES (?, ?, ?, ?, 'admin')")
      .run(randomBytes(16).toString("hex"), username.trim().toLowerCase(), displayName.trim(), hashPassword(password));
    console.info("Conta inicial de administrador criada.");
  }
}
bootstrapFirstAdmin();

// Recuperação administrativa de uso único, ativada temporariamente por variável Railway.
function applyOneTimeAdminRecovery() {
  const password = process.env.ADMIN_RECOVERY_PASSWORD;
  if (!password) return;
  const alreadyApplied = db.prepare("SELECT id FROM admin_recovery_once WHERE id='douglas'").get();
  if (alreadyApplied) return;
  const username = "douglas";
  const displayName = "Douglas Antunes M. Filho";
  const existing = db.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").get(username) as {id:string}|undefined;
  const apply = db.transaction(() => {
    if (existing) {
      db.prepare("UPDATE users SET display_name=?, password_hash=?, role='admin', access_level='admin', active=1, allow_password_change=1, session_version=session_version+1 WHERE id=?")
        .run(displayName, hashPassword(password), existing.id);
    } else {
      db.prepare("INSERT INTO users (id, username, display_name, password_hash, role, access_level, active, allow_password_change) VALUES (?, ?, ?, ?, 'admin', 'admin', 1, 1)")
        .run(randomBytes(16).toString("hex"), username, displayName, hashPassword(password));
    }
    db.prepare("INSERT OR IGNORE INTO admin_recovery_once (id) VALUES ('douglas')").run();
  });
  apply();
  console.info("Recuperação administrativa de uso único aplicada.");
}
applyOneTimeAdminRecovery();

try { db.exec("ALTER TABLE freights ADD COLUMN requester_user_id TEXT"); } catch {}
db.exec(`CREATE TABLE IF NOT EXISTS freight_audit (
 id TEXT PRIMARY KEY, solicitacao TEXT NOT NULL, actor_user_id TEXT NOT NULL, actor_name TEXT NOT NULL,
 action TEXT NOT NULL, previous_status TEXT, new_status TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_freight_audit_solicitacao ON freight_audit(solicitacao, created_at DESC);`);

export type FreightStatus = "Pendente" | "Em análise" | "Aprovado" | "Reprovado";
export type Freight = { solicitacao: string; transportadora: string; origem: string; destino: string; valor: number; dataSolicitacao: string; responsavel: string; status: FreightStatus; dataAtualizacao: string; observacoes: string };
const allowedStatuses: FreightStatus[] = ["Pendente", "Em análise", "Aprovado", "Reprovado"];
const upsert = db.prepare(`
  INSERT INTO freights (solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes, updatedAt)
  VALUES (@solicitacao, @transportadora, @origem, @destino, @valor, @dataSolicitacao, @responsavel, @status, @dataAtualizacao, @observacoes, CURRENT_TIMESTAMP)
  ON CONFLICT(solicitacao) DO UPDATE SET transportadora=excluded.transportadora, origem=excluded.origem,
  destino=excluded.destino, valor=excluded.valor, dataSolicitacao=excluded.dataSolicitacao,
  responsavel=excluded.responsavel,
  observacoes=excluded.observacoes, updatedAt=CURRENT_TIMESTAMP
`);
export function listFreights(): Freight[] {
  return db.prepare("SELECT solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes FROM freights ORDER BY dataSolicitacao DESC, solicitacao ASC").all() as Freight[];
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
    return { solicitacao, transportadora: str("transportadora"), origem: str("origem"), destino: str("destino"), valor, dataSolicitacao: str("dataSolicitacao", 30), responsavel: str("responsavel"), status, dataAtualizacao: str("dataAtualizacao", 30), observacoes: str("observacoes", 2000) };
  });
  db.transaction((rows: Freight[]) => rows.forEach(row => upsert.run(row)))(normalized);
  return { imported: normalized.length, records: listFreights() };
}
export function createFreightRequest(input: { solicitacao: string; transportadora: string; origem: string; destino: string; valor: number; dataSolicitacao: string; responsavel: string; observacoes: string; requesterUserId: string }) {
  const create = db.transaction(() => {
    db.prepare(`INSERT INTO freights (solicitacao,transportadora,origem,destino,valor,dataSolicitacao,responsavel,status,dataAtualizacao,observacoes,requester_user_id)
      VALUES (@solicitacao,@transportadora,@origem,@destino,@valor,@dataSolicitacao,@responsavel,'Pendente',@dataSolicitacao,@observacoes,@requesterUserId)`).run({ solicitacao: input.solicitacao, transportadora: input.transportadora, origem: input.origem, destino: input.destino, valor: input.valor, dataSolicitacao: input.dataSolicitacao, responsavel: input.responsavel, observacoes: input.observacoes, requesterUserId: input.requesterUserId });
    db.prepare("INSERT INTO freight_audit (id,solicitacao,actor_user_id,actor_name,action,new_status) VALUES (?,?,?,?,?,?)")
      .run(randomBytes(16).toString("hex"),input.solicitacao,input.requesterUserId,input.responsavel,"SOLICITADO","Pendente");
  });
  create();
  return db.prepare("SELECT solicitacao,transportadora,origem,destino,valor,dataSolicitacao,responsavel,status,dataAtualizacao,observacoes FROM freights WHERE solicitacao=?").get(input.solicitacao) as Freight;
}
export function updateFreightStatus(solicitacao: string, status: FreightStatus, actor: AppUser): Freight | undefined {
  if (!allowedStatuses.includes(status)) throw new Error("Status inválido.");
  const update = db.transaction(() => {
    const current = db.prepare("SELECT status,requester_user_id,responsavel FROM freights WHERE solicitacao=?").get(solicitacao) as {status:FreightStatus;requester_user_id:string|null;responsavel:string}|undefined;
    if (!current) return false;
    if (current.status === "Aprovado" || current.status === "Reprovado") throw new Error("Esta solicitação já foi finalizada e não pode ser alterada.");
    if ((current.requester_user_id === actor.id || (!current.requester_user_id && current.responsavel.trim().toLocaleLowerCase() === actor.displayName.trim().toLocaleLowerCase())) && (status === "Aprovado" || status === "Reprovado")) throw new Error("Você não pode aprovar ou rejeitar uma solicitação criada por você.");
    if (status === current.status) throw new Error("A solicitação já está neste status.");
    if (status === "Pendente") throw new Error("Não é permitido retornar uma solicitação para Pendente.");
    db.prepare("UPDATE freights SET status=?,dataAtualizacao=?,updatedAt=CURRENT_TIMESTAMP WHERE solicitacao=?")
      .run(status,new Date().toISOString().slice(0,10),solicitacao);
    db.prepare("INSERT INTO freight_audit (id,solicitacao,actor_user_id,actor_name,action,previous_status,new_status) VALUES (?,?,?,?,?,?,?)")
      .run(randomBytes(16).toString("hex"),solicitacao,actor.id,actor.displayName,status==="Aprovado"?"APROVADO":status==="Reprovado"?"REJEITADO":"EM_ANALISE",current.status,status);
    return true;
  });
  if (!update()) return undefined;
  return db.prepare("SELECT solicitacao,transportadora,origem,destino,valor,dataSolicitacao,responsavel,status,dataAtualizacao,observacoes FROM freights WHERE solicitacao=?").get(solicitacao) as Freight | undefined;
}
export function listFreightAudit(solicitacao?: string) {
  const rows = solicitacao
    ? db.prepare("SELECT id,solicitacao,actor_name,action,previous_status,new_status,created_at FROM freight_audit WHERE solicitacao=? ORDER BY created_at DESC LIMIT 500").all(solicitacao)
    : db.prepare("SELECT id,solicitacao,actor_name,action,previous_status,new_status,created_at FROM freight_audit ORDER BY created_at DESC LIMIT 500").all();
  return rows;
}

  if (!allowedStatuses.includes(status)) throw new Error("Status inválido.");
  db.prepare("UPDATE freights SET status = ?, dataAtualizacao = ?, updatedAt = CURRENT_TIMESTAMP WHERE solicitacao = ?").run(status, new Date().toISOString().slice(0, 10), solicitacao);
  return db.prepare("SELECT solicitacao, transportadora, origem, destino, valor, dataSolicitacao, responsavel, status, dataAtualizacao, observacoes FROM freights WHERE solicitacao = ?").get(solicitacao) as Freight | undefined;
}

export function changeOwnPassword(id: string, currentPassword: string, newPassword: string) {
  const row = db.prepare("SELECT password_hash, allow_password_change FROM users WHERE id=? AND active=1").get(id) as {password_hash:string;allow_password_change:number}|undefined;
  if (!row) throw new Error("Conta não encontrada.");
  if (!row.allow_password_change) throw new Error("A alteração de senha não está liberada para esta conta. Solicite ao administrador.");
  if (!verifyUserPassword(currentPassword,row.password_hash)) throw new Error("A senha atual está incorreta.");
  if (newPassword.length < 12 || newPassword.length > 128) throw new Error("A nova senha deve ter entre 12 e 128 caracteres.");
  db.prepare("UPDATE users SET password_hash=?, session_version=session_version+1 WHERE id=?").run(hashPassword(newPassword),id);
}
