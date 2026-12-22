import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { config } from "@/config/env";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;
/** Transação aberta por `db.transaction(async (tx) => ...)`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Abre o banco. `url` aceita `libsql://...` (Turso, com `authToken`) ou `file:caminho.db` (SQLite local).
 * Tudo é assíncrono: no Turso cada consulta é uma ida e volta pela rede.
 */
export function criarDb(url: string = config.db.url, authToken: string | undefined = config.db.authToken): Db {
  return drizzle(createClient({ url, authToken }), { schema });
}

let _db: Db | undefined;
/** Conexão única do processo (Server Components, actions, rotas). */
export function getDb(): Db {
  return (_db ??= criarDb());
}

export { schema };
