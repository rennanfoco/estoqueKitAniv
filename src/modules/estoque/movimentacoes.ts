import type { Tx } from "@/db";
import { movimentacoes } from "@/db/schema";

type NovaMovimentacao = typeof movimentacoes.$inferInsert;

/** Única porta de escrita do log imutável de movimentações. */
export function registrarMovimentacao(tx: Tx, m: NovaMovimentacao): void {
  tx.insert(movimentacoes).values(m).run();
}
