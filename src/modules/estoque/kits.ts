import { and, desc, eq, inArray, ne } from "drizzle-orm";
import type { Db, Tx } from "@/db";
import { kits } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";
import { carregarBase, estoqueHoje, indiceDaRemessa, type Base } from "./previsao";

/**
 * Escolhe `quantidade` kits da unidade para sair dela, começando pelas remessas mais novas: assim a sobra
 * que veio de semestres anteriores não muda retroativamente.
 */
export async function escolherKits(tx: Tx, base: Base, unidadeId: number, quantidade: number) {
  const periodo = new Map(base.remessas.map((r) => [r.id, indiceDaRemessa(base, r.semestre)]));
  const disponiveis = await tx
    .select({ id: kits.id, remessaId: kits.remessaId })
    .from(kits)
    .where(and(eq(kits.unidadeId, unidadeId), ne(kits.status, "baixado")))
    .orderBy(desc(kits.id));
  return disponiveis
    .sort((a, b) => periodo.get(b.remessaId)! - periodo.get(a.remessaId)!)
    .slice(0, quantidade);
}

export async function darBaixa(tx: Tx, base: Base, unidadeId: number, quantidade: number, usuario: string, detalhe: string) {
  const ids = (await escolherKits(tx, base, unidadeId, quantidade)).map((k) => k.id);
  for (let i = 0; i < ids.length; i += 100) {
    await tx.update(kits).set({ status: "baixado" }).where(inArray(kits.id, ids.slice(i, i + 100)));
  }
  await registrarMovimentacao(tx, ids.map((kitId) => ({ tipo: "baixa" as const, kitId, usuario, detalhe })));
}

/** Baixa (perda/dano/descarte) com motivo. Tudo ou nada: false se não houver kits suficientes em estoque. */
export async function baixarKits(
  db: Db, unidadeId: number, quantidade: number, motivo: string, usuario: string, hoje?: string,
): Promise<boolean> {
  if (!Number.isInteger(quantidade) || quantidade < 1 || !motivo.trim()) return false;
  return db.transaction(async (tx) => {
    const base = await carregarBase(tx, hoje);
    if ((estoqueHoje(base).get(unidadeId)?.quantidade ?? 0) < quantidade) return false;
    await darBaixa(tx, base, unidadeId, quantidade, usuario, motivo.trim());
    return true;
  });
}
