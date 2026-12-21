import { desc } from "drizzle-orm";
import type { Db } from "@/db";
import { kits, movimentacoes, remessas, unidades } from "@/db/schema";
import type { Semestre } from "./saldo";

export const listarUnidades = (db: Db) => db.select().from(unidades).all();

export const nomesDasUnidades = (db: Db): Map<number, string> => new Map(listarUnidades(db).map((u) => [u.id, u.nome]));

export const listarRemessas = (db: Db) => db.select().from(remessas).orderBy(desc(remessas.id)).all();

/** Últimas movimentações, já com a unidade do kit envolvido. */
export function ultimasMovimentacoes(db: Db, limite = 30) {
  const nomes = nomesDasUnidades(db);
  const unidadeDoKit = new Map(db.select({ id: kits.id, unidadeId: kits.unidadeId }).from(kits).all().map((k) => [k.id, k.unidadeId]));
  return db.select().from(movimentacoes).orderBy(desc(movimentacoes.id)).limit(limite).all()
    .map((m) => ({ ...m, unidade: m.kitId ? (nomes.get(unidadeDoKit.get(m.kitId)!) ?? null) : null }));
}

export interface Periodo {
  ano: number;
  semestre: Semestre;
}

/**
 * Período que o estoque atende: o da remessa mais recente (rótulo "AAAA-S1"/"AAAA-S2");
 * se o rótulo não seguir esse padrão, o semestre corrente.
 */
export function periodoPlanejado(db: Db, hoje = new Date()): Periodo {
  const m = /^(\d{4})-S([12])$/.exec(listarRemessas(db)[0]?.semestre ?? "");
  if (m) return { ano: Number(m[1]), semestre: Number(m[2]) as Semestre };
  return { ano: hoje.getFullYear(), semestre: hoje.getMonth() < 6 ? 1 : 2 };
}
