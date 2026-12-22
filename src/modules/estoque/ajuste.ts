import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { kits, remessas } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

export type ResultadoAjuste = "ok" | "invalido" | "desatualizado" | "sem_remessa";

/** Teto por ajuste, para um erro de digitação não criar milhares de kits. */
const MAXIMO = 5000;

/**
 * Corrige a quantidade de kits livres de uma unidade. Para mais, cria kits na remessa mais recente;
 * para menos, dá baixa nos livres mais antigos. Reservados e entregues não mudam.
 * `esperado` é o número que a pessoa via na tela: se o estoque mudou nesse meio tempo, nada é alterado.
 */
export async function ajustarEstoque(
  db: Db, unidadeId: number, esperado: number, novo: number, usuario: string,
): Promise<ResultadoAjuste> {
  if (!Number.isInteger(novo) || novo < 0 || novo > MAXIMO) return "invalido";
  return db.transaction(async (tx) => {
    const livres = await tx
      .select({ id: kits.id })
      .from(kits)
      .where(and(eq(kits.unidadeId, unidadeId), eq(kits.status, "em_estoque")))
      .orderBy(asc(kits.id));
    if (livres.length !== esperado) return "desatualizado";
    const diferenca = novo - livres.length;
    if (diferenca === 0) return "ok";
    const detalhe = `ajuste manual: ${livres.length} → ${novo}`;

    if (diferenca < 0) {
      const ids = livres.slice(0, -diferenca).map((k) => k.id);
      await tx.update(kits).set({ status: "baixado" }).where(inArray(kits.id, ids));
      await registrarMovimentacao(tx, ids.map((kitId) => ({ tipo: "baixa" as const, kitId, usuario, detalhe })));
      return "ok";
    }

    const [remessa] = await tx.select({ id: remessas.id }).from(remessas).orderBy(desc(remessas.id)).limit(1);
    if (!remessa) return "sem_remessa";
    const novos = Array.from({ length: diferenca }, () => ({ remessaId: remessa.id, unidadeId }));
    for (let i = 0; i < novos.length; i += 100) {
      const criados = await tx.insert(kits).values(novos.slice(i, i + 100)).returning({ id: kits.id });
      await registrarMovimentacao(tx, criados.map((k) => ({ tipo: "entrada" as const, kitId: k.id, usuario, detalhe })));
    }
    return "ok";
  });
}
