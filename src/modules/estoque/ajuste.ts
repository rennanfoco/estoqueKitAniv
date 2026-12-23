import type { Db, Tx } from "@/db";
import { kits, remessas } from "@/db/schema";
import { darBaixa } from "./kits";
import { registrarMovimentacao } from "./movimentacoes";
import { carregarBase, doIndice, estoqueHoje, rotulo, type Base } from "./previsao";

export type ResultadoAjuste = "ok" | "invalido" | "desatualizado" | "sem_remessa";

/** Teto por ajuste, para um erro de digitação não criar milhares de kits. */
const MAXIMO = 5000;

/** Remessa do semestre em andamento; se ainda não existe, cria uma marcada como ajuste. */
export async function remessaParaAjuste(tx: Tx, base: Base, observacao = "Ajuste manual de estoque"): Promise<number | null> {
  const recentes = [...base.remessas].sort((a, b) => b.id - a.id);
  if (!recentes.length) return null;
  const semestre = rotulo(doIndice(base.foco));
  const existente = recentes.find((r) => r.semestre === semestre);
  if (existente) return existente.id;
  const [nova] = await tx
    .insert(remessas)
    .values({
      semestre, dataRecebimento: base.hoje,
      valorUnitarioCentavos: recentes[0].valorUnitarioCentavos, observacao,
    })
    .returning({ id: remessas.id });
  return nova.id;
}

/**
 * Corrige a quantidade de kits que a unidade tem hoje. Para mais, cria kits; para menos, dá baixa.
 * `esperado` é o número que a pessoa via na tela: se o estoque mudou nesse meio tempo, nada é alterado.
 */
export async function ajustarEstoque(
  db: Db, unidadeId: number, esperado: number, novo: number, usuario: string, hoje?: string,
): Promise<ResultadoAjuste> {
  if (!Number.isInteger(novo) || novo < 0 || novo > MAXIMO) return "invalido";
  return db.transaction(async (tx) => {
    const base = await carregarBase(tx, hoje);
    const atual = estoqueHoje(base).get(unidadeId);
    if (!atual || atual.quantidade !== esperado) return "desatualizado";
    if (novo === atual.quantidade) return "ok";
    const detalhe = `ajuste manual: ${atual.quantidade} → ${novo}`;

    if (novo < atual.quantidade) {
      await darBaixa(tx, base, unidadeId, atual.quantidade - novo, usuario, detalhe);
      return "ok";
    }

    const remessaId = await remessaParaAjuste(tx, base);
    if (remessaId == null) return "sem_remessa";
    // quem já passou sem kit consumiria parte dos novos; repõe para o número salvo ser o que aparece
    const quantidade = novo - atual.quantidade + atual.descoberto;
    const novos = Array.from({ length: quantidade }, () => ({ remessaId, unidadeId }));
    for (let i = 0; i < novos.length; i += 100) {
      const criados = await tx.insert(kits).values(novos.slice(i, i + 100)).returning({ id: kits.id });
      await registrarMovimentacao(tx, criados.map((k) => ({ tipo: "entrada" as const, kitId: k.id, usuario, detalhe })));
    }
    return "ok";
  });
}
