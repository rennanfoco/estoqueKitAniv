import { desc } from "drizzle-orm";
import type { Db } from "@/db";
import { kits, movimentacoes, remessas, unidades } from "@/db/schema";

export const listarUnidades = (db: Db) => db.select().from(unidades);

export const nomesDasUnidades = async (db: Db): Promise<Map<number, string>> =>
  new Map((await listarUnidades(db)).map((u) => [u.id, u.nome]));

export const listarRemessas = (db: Db) => db.select().from(remessas).orderBy(desc(remessas.id));

/** Últimas movimentações, já com a unidade do kit envolvido. */
export async function ultimasMovimentacoes(db: Db, limite = 30) {
  const [nomes, todosKits, movs] = await Promise.all([
    nomesDasUnidades(db),
    db.select({ id: kits.id, unidadeId: kits.unidadeId }).from(kits),
    db.select().from(movimentacoes).orderBy(desc(movimentacoes.id)).limit(limite),
  ]);
  const unidadeDoKit = new Map(todosKits.map((k) => [k.id, k.unidadeId]));
  return movs.map((m) => ({ ...m, unidade: m.kitId ? (nomes.get(unidadeDoKit.get(m.kitId)!) ?? null) : null }));
}
