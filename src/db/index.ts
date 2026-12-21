import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { config } from "@/config/env";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;
/** Transação aberta por `db.transaction(tx => ...)`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function criarDb(arquivo: string = config.dbPath): Db {
  const sqlite = new Database(arquivo);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

let _db: Db | undefined;
/** Conexão única do processo (Server Components, actions, rotas). */
export function getDb(): Db {
  return (_db ??= criarDb());
}

export { schema };
