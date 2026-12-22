import type { Db } from "@/db";
import {
  aniversariantesDoPeriodo, aniversarioEm, carregarBase, doIndice, indiceDe, periodoDaData, previsaoPorUnidade, rotulo,
  temDireito, type Base,
} from "@/modules/estoque";

/** Semestres já controlados, do primeiro até o que está em foco. */
const semestres = (base: Base): number[] => Array.from({ length: base.foco - base.inicio + 1 }, (_, i) => base.inicio + i);

/** Valor do kit: o da remessa mais recente do semestre; sem remessa nele, o da mais recente de todas. */
function valorDoKit(base: Base, indice: number): number {
  const recentes = [...base.remessas].sort((a, b) => b.id - a.id);
  return (recentes.find((r) => r.semestre === rotulo(doIndice(indice))) ?? recentes[0])?.valorUnitarioCentavos ?? 0;
}

export interface LinhaSemestre {
  semestre: string; kitsNovos: number; aniversariantes: number; entregues: number; sobra: number; falta: number;
}

export async function resumoPorSemestre(db: Db, hoje?: string): Promise<LinhaSemestre[]> {
  const base = await carregarBase(db, hoje);
  return semestres(base).map((i) => {
    const linhas = previsaoPorUnidade(base, i);
    const soma = (f: (l: (typeof linhas)[number]) => number) => linhas.reduce((n, l) => n + f(l), 0);
    return {
      semestre: rotulo(doIndice(i)),
      kitsNovos: soma((l) => l.recebidos),
      aniversariantes: soma((l) => l.aniversariantes),
      entregues: soma((l) => l.entregues),
      sobra: soma((l) => Math.max(0, l.saldo)),
      falta: soma((l) => Math.max(0, -l.saldo)),
    };
  });
}

/**
 * Kits que sobraram porque a pessoa foi desligada depois do pedido e antes do aniversário.
 * Desligamentos anteriores à primeira remessa não contam: já ficaram fora do orçamento.
 */
export async function economiaDesligamentos(db: Db, hoje?: string): Promise<{ sobraram: number; valorCentavos: number }> {
  const base = await carregarBase(db, hoje);
  const pedido = base.remessas.map((r) => r.dataRecebimento).sort()[0];
  let sobraram = 0;
  let valorCentavos = 0;
  if (!pedido) return { sobraram, valorCentavos };
  for (const i of semestres(base)) {
    const { ano, semestre } = doIndice(i);
    for (const c of base.colaboradores) {
      const data = aniversarioEm(c.dataNascimento, ano);
      const saiuDepoisDoPedido = c.status === "desligado" && !!c.dataDesligamento && c.dataDesligamento >= pedido;
      if (periodoDaData(data).semestre !== semestre || !saiuDepoisDoPedido || temDireito(c, data)) continue;
      sobraram++;
      valorCentavos += valorDoKit(base, i);
    }
  }
  return { sobraram, valorCentavos };
}

export interface LinhaEntrega {
  colaborador: string;
  idRh: string;
  unidade: string | null;
  /** Só Matriz tem centro de custo; loja fica nulo. */
  centroCusto: string | null;
  /** Data do aniversário. */
  data: string;
  valorCentavos: number;
}

/** Kits entregues (aniversários que já chegaram), opcionalmente só de um ano. */
export async function entregas(db: Db, ano?: number, hoje?: string): Promise<LinhaEntrega[]> {
  const base = await carregarBase(db, hoje);
  const nomes = new Map(base.unidades.map((u) => [u.id, u.nome]));
  return semestres(base)
    .filter((i) => !ano || i === indiceDe({ ano, semestre: 1 }) || i === indiceDe({ ano, semestre: 2 }))
    .flatMap((i) => aniversariantesDoPeriodo(base, i).filter((a) => a.entregue).map(({ colaborador: c, data }) => ({
      colaborador: c.nome, idRh: c.idRh, unidade: c.unidadeId ? (nomes.get(c.unidadeId) ?? null) : null,
      centroCusto: c.centroCusto, data, valorCentavos: valorDoKit(base, i),
    })));
}

export interface LinhaRateio {
  /** Centro de custo (Matriz) ou nome da loja. */
  centroDeCusto: string;
  total: number;
  valorCentavos: number;
}

/** Rateio: kits entregues e custo por centro de custo (Matriz) ou por loja. */
export async function rateioPorCentroDeCusto(db: Db, ano: number, hoje?: string): Promise<LinhaRateio[]> {
  const m = new Map<string, LinhaRateio>();
  for (const e of await entregas(db, ano, hoje)) {
    const chave = e.centroCusto ?? e.unidade ?? "Sem unidade";
    const l = m.get(chave) ?? { centroDeCusto: chave, total: 0, valorCentavos: 0 };
    l.total++;
    l.valorCentavos += e.valorCentavos;
    m.set(chave, l);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.centroDeCusto.localeCompare(b.centroDeCusto));
}
