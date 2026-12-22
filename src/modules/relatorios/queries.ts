import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { atribuicoes, colaboradores, kits, movimentacoes, remessas, unidades } from "@/db/schema";

export interface LinhaRemessa {
  semestre: string; recebidos: number; emEstoque: number; reservados: number; entregues: number; baixados: number;
}
export function resumoPorRemessa(db: Db): Promise<LinhaRemessa[]> {
  return db.select({
    semestre: remessas.semestre,
    recebidos: sql<number>`count(*)`.mapWith(Number),
    emEstoque: sql<number>`coalesce(sum(${kits.status}='em_estoque'),0)`.mapWith(Number),
    reservados: sql<number>`coalesce(sum(${kits.status}='reservado'),0)`.mapWith(Number),
    entregues: sql<number>`coalesce(sum(${kits.status}='entregue'),0)`.mapWith(Number),
    baixados: sql<number>`coalesce(sum(${kits.status}='baixado'),0)`.mapWith(Number),
  }).from(kits).innerJoin(remessas, eq(kits.remessaId, remessas.id)).groupBy(remessas.semestre).orderBy(remessas.semestre);
}

/** Kits devolvidos ao estoque por desligamento e quantos já foram reaproveitados (reservados de novo depois). */
export async function economiaDesligamentos(db: Db) {
  const reaproveitado = sql`exists (select 1 from movimentacoes m2 where m2.kit_id = ${movimentacoes.kitId} and m2.tipo = 'reserva' and m2.id > ${movimentacoes.id})`;
  const [r] = await db.select({
    liberados: sql<number>`count(*)`.mapWith(Number),
    reaproveitados: sql<number>`coalesce(sum(${reaproveitado}),0)`.mapWith(Number),
    valorReaproveitadoCentavos: sql<number>`coalesce(sum(case when ${reaproveitado} then ${remessas.valorUnitarioCentavos} else 0 end),0)`.mapWith(Number),
  }).from(movimentacoes).innerJoin(kits, eq(movimentacoes.kitId, kits.id)).innerJoin(remessas, eq(kits.remessaId, remessas.id))
    .where(eq(movimentacoes.tipo, "liberacao"));
  return r;
}

export interface KitLiberado {
  kitId: number;
  unidade: string;
  liberadoEm: string;
  /** Já foi reservado de novo depois de liberado. */
  reaproveitado: boolean;
}

/** Últimos kits devolvidos ao estoque por desligamento. */
export async function ultimosLiberados(db: Db, limite = 5): Promise<KitLiberado[]> {
  const linhas = await db
    .select({
      kitId: kits.id,
      unidade: unidades.nome,
      liberadoEm: movimentacoes.criadoEm,
      reaproveitado: sql<number>`exists (select 1 from movimentacoes m2 where m2.kit_id = ${movimentacoes.kitId} and m2.tipo = 'reserva' and m2.id > ${movimentacoes.id})`.mapWith(Number),
    })
    .from(movimentacoes)
    .innerJoin(kits, eq(movimentacoes.kitId, kits.id))
    .innerJoin(unidades, eq(kits.unidadeId, unidades.id))
    .where(eq(movimentacoes.tipo, "liberacao"))
    .orderBy(desc(movimentacoes.id))
    .limit(limite);
  return linhas.map((l) => ({ ...l, reaproveitado: l.reaproveitado === 1 }));
}

export interface LinhaEntrega {
  colaborador: string;
  idRh: string;
  unidade: string | null;
  /** Só Matriz tem centro de custo; loja fica nulo. */
  centroCusto: string | null;
  ano: number;
  entregueEm: string | null;
  entreguePor: string | null;
  /** Custo do kit entregue (valor unitário da remessa de origem). */
  valorCentavos: number;
}
export function entregas(db: Db, ano?: number): Promise<LinhaEntrega[]> {
  return db.select({
    colaborador: colaboradores.nome, idRh: colaboradores.idRh, unidade: unidades.nome, centroCusto: colaboradores.centroCusto,
    ano: atribuicoes.anoAniversario, entregueEm: atribuicoes.entregueEm, entreguePor: atribuicoes.entreguePor,
    valorCentavos: remessas.valorUnitarioCentavos,
  }).from(atribuicoes).innerJoin(colaboradores, eq(atribuicoes.colaboradorId, colaboradores.id))
    .innerJoin(kits, eq(atribuicoes.kitId, kits.id)).innerJoin(remessas, eq(kits.remessaId, remessas.id))
    .leftJoin(unidades, eq(colaboradores.unidadeId, unidades.id))
    .where(and(eq(atribuicoes.status, "entregue"), ano ? eq(atribuicoes.anoAniversario, ano) : undefined))
    .orderBy(atribuicoes.entregueEm);
}

export interface LinhaRateio {
  /** Centro de custo (Matriz) ou nome da loja. */
  centroDeCusto: string;
  total: number;
  valorCentavos: number;
}

/** Rateio: kits entregues e custo por centro de custo (Matriz) ou por loja. */
export async function rateioPorCentroDeCusto(db: Db, ano: number): Promise<LinhaRateio[]> {
  const m = new Map<string, LinhaRateio>();
  for (const e of await entregas(db, ano)) {
    const chave = e.centroCusto ?? e.unidade ?? "Sem unidade";
    const l = m.get(chave) ?? { centroDeCusto: chave, total: 0, valorCentavos: 0 };
    l.total++;
    l.valorCentavos += e.valorCentavos;
    m.set(chave, l);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.centroDeCusto.localeCompare(b.centroDeCusto));
}

