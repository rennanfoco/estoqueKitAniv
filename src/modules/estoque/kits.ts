import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { kits } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

/**
 * Baixa (perda/dano/descarte) de `quantidade` kits livres de uma unidade, os mais antigos primeiro.
 * Kits são idênticos, por isso se informa a unidade e a quantidade. Tudo ou nada: retorna false se
 * não houver kits livres suficientes.
 */
export async function baixarKits(db: Db, unidadeId: number, quantidade: number, motivo: string, usuario: string): Promise<boolean> {
  if (!Number.isInteger(quantidade) || quantidade < 1 || !motivo.trim()) return false;
  return db.transaction(async (tx) => {
    const livres = await tx
      .select({ id: kits.id })
      .from(kits)
      .where(and(eq(kits.unidadeId, unidadeId), eq(kits.status, "em_estoque")))
      .orderBy(asc(kits.id))
      .limit(quantidade);
    if (livres.length < quantidade) return false;
    await tx.update(kits).set({ status: "baixado" }).where(inArray(kits.id, livres.map((k) => k.id)));
    await registrarMovimentacao(tx, livres.map((k) => ({ tipo: "baixa" as const, kitId: k.id, usuario, detalhe: motivo.trim() })));
    return true;
  });
}
