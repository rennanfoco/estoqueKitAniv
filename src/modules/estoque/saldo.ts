import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { atribuicoes, colaboradores, kits } from "@/db/schema";

export interface Saldo {
  unidadeId: number;
  emEstoque: number;
  reservado: number;
  entregue: number;
  baixado: number;
}

export function saldoPorUnidade(db: Db): Promise<Saldo[]> {
  return db
    .select({
      unidadeId: kits.unidadeId,
      emEstoque: sql<number>`sum(${kits.status} = 'em_estoque')`.mapWith(Number),
      reservado: sql<number>`sum(${kits.status} = 'reservado')`.mapWith(Number),
      entregue: sql<number>`sum(${kits.status} = 'entregue')`.mapWith(Number),
      baixado: sql<number>`sum(${kits.status} = 'baixado')`.mapWith(Number),
    })
    .from(kits)
    .groupBy(kits.unidadeId);
}

export interface DeficitUnidade {
  unidadeId: number | null;
  semKit: number;
  livres: number;
  /** negativo = faltam kits */
  saldo: number;
}

export type Semestre = 1 | 2;

/** Meses de aniversário cobertos por cada remessa semestral: S1 = jan-jun, S2 = jul-dez. */
const MESES_DO_SEMESTRE: Record<Semestre, [number, number]> = { 1: [1, 6], 2: [7, 12] };

/**
 * Aniversariantes ativos do semestre sem kit em `ano` vs. kits livres, por unidade.
 * Cada remessa cobre os aniversários de um semestre (≈ metade dos colaboradores), então só eles contam.
 */
export async function deficitPorUnidade(db: Db, ano: number, semestre: Semestre): Promise<DeficitUnidade[]> {
  const [de, ate] = MESES_DO_SEMESTRE[semestre];
  const semKit = await db
    .select({ unidadeId: colaboradores.unidadeId, n: sql<number>`count(*)`.mapWith(Number) })
    .from(colaboradores)
    .where(
      and(
        eq(colaboradores.status, "ativo"),
        sql`cast(substr(${colaboradores.dataNascimento}, 6, 2) as integer) between ${de} and ${ate}`,
        sql`not exists (select 1 from ${atribuicoes} a where a.colaborador_id = ${colaboradores.id} and a.ano_aniversario = ${ano} and a.status != 'cancelado')`,
      ),
    )
    .groupBy(colaboradores.unidadeId);
  const livres = new Map((await saldoPorUnidade(db)).map((s) => [s.unidadeId, s.emEstoque]));
  return semKit.map((r) => {
    const l = r.unidadeId == null ? 0 : (livres.get(r.unidadeId) ?? 0);
    return { unidadeId: r.unidadeId, semKit: r.n, livres: l, saldo: l - r.n };
  });
}
