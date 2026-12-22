import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { criarDb, type Db } from "./index";
import { migrarDb } from "./migrar";

/** Banco SQLite temporário e já migrado, isolado por teste (arquivo no diretório temporário do sistema). */
export async function criarDbDeTeste(): Promise<Db> {
  const dir = mkdtempSync(path.join(tmpdir(), "kits-teste-"));
  const db = criarDb(`file:${path.join(dir, "teste.db").replace(/\\/g, "/")}`, undefined);
  await migrarDb(db);
  return db;
}

/** Primeiro registro de uma consulta (para `const x = await primeiro(db.insert(...).returning())`). */
export const primeiro = async <T>(consulta: PromiseLike<T[]>): Promise<T> => (await consulta)[0];
