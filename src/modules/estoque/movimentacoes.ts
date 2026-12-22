import type { Tx } from "@/db";
import { movimentacoes } from "@/db/schema";

type NovaMovimentacao = typeof movimentacoes.$inferInsert;

/** Única porta de escrita do log imutável de movimentações (aceita várias de uma vez, em um só comando). */
export async function registrarMovimentacao(tx: Tx, m: NovaMovimentacao | NovaMovimentacao[]): Promise<void> {
  const lista = Array.isArray(m) ? m : [m];
  for (let i = 0; i < lista.length; i += 100) {
    await tx.insert(movimentacoes).values(lista.slice(i, i + 100));
  }
}
