import { inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { kits } from "@/db/schema";
import { remessaParaAjuste } from "./ajuste";
import { escolherKits } from "./kits";
import { registrarMovimentacao } from "./movimentacoes";
import { carregarBase, estoqueHoje, indiceDaRemessa } from "./previsao";

export type ResultadoDoacao = "ok" | "invalido" | "insuficiente";

/** Passa kits que a unidade `origem` tem hoje para a unidade `destino`. Tudo ou nada. */
export async function doarKits(
  db: Db, origem: number, destino: number, quantidade: number, usuario: string, hoje?: string,
): Promise<ResultadoDoacao> {
  if (!Number.isInteger(quantidade) || quantidade < 1 || origem === destino) return "invalido";
  return db.transaction(async (tx) => {
    const base = await carregarBase(tx, hoje);
    const de = base.unidades.find((u) => u.id === origem);
    const para = base.unidades.find((u) => u.id === destino);
    if (!de || !para) return "invalido";
    if ((estoqueHoje(base).get(origem)?.quantidade ?? 0) < quantidade) return "insuficiente";

    const escolhidos = await escolherKits(tx, base, origem, quantidade);
    const periodo = new Map(base.remessas.map((r) => [r.id, indiceDaRemessa(base, r.semestre)]));
    // Kit que sobrou de semestre anterior entra no destino no semestre atual; senão a falta antiga
    // do destino, que não passa adiante, "consumiria" a doação.
    const antigos = escolhidos.filter((k) => periodo.get(k.remessaId)! < base.foco).map((k) => k.id);
    const remessaAtual = antigos.length ? await remessaParaAjuste(tx, base, "Doação entre unidades") : null;

    const ids = escolhidos.map((k) => k.id);
    for (let i = 0; i < ids.length; i += 100) {
      await tx.update(kits).set({ unidadeId: destino }).where(inArray(kits.id, ids.slice(i, i + 100)));
    }
    for (let i = 0; i < antigos.length; i += 100) {
      await tx.update(kits).set({ remessaId: remessaAtual! }).where(inArray(kits.id, antigos.slice(i, i + 100)));
    }
    const detalhe = `doação: ${de.nome} → ${para.nome}`;
    await registrarMovimentacao(tx, ids.map((kitId) => ({ tipo: "transferencia" as const, kitId, usuario, detalhe })));
    return "ok";
  });
}
