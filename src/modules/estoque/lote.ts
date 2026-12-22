import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { atribuicoes, colaboradores, kits } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

export interface ResultadoLote {
  reservados: number;
  /** Aniversariantes que ficaram sem kit (unidade sem kit livre ou colaborador sem unidade). */
  semKit: number;
}

const LOTE = 100;

/**
 * Reserva um kit para cada aniversariante ativo de `mes`/`ano` que ainda não tem, opcionalmente só
 * de uma unidade. Usa apenas kits da própria unidade (transferência continua sendo decisão manual).
 * Ordem: dia do aniversário, para que, faltando kit, os primeiros aniversários sejam atendidos.
 * Poucas idas ao banco (importante no Turso): lê tudo, decide em memória e grava em lotes.
 */
export async function reservarEmLote(db: Db, mes: number, ano: number, usuario: string, unidadeId?: number): Promise<ResultadoLote> {
  const mm = String(mes).padStart(2, "0");
  return db.transaction(async (tx) => {
    const pendentes = await tx
      .select({ id: colaboradores.id, unidadeId: colaboradores.unidadeId })
      .from(colaboradores)
      .where(
        and(
          eq(colaboradores.status, "ativo"),
          sql`substr(${colaboradores.dataNascimento}, 6, 2) = ${mm}`,
          unidadeId != null ? eq(colaboradores.unidadeId, unidadeId) : undefined,
          sql`not exists (select 1 from ${atribuicoes} a where a.colaborador_id = ${colaboradores.id} and a.ano_aniversario = ${ano} and a.status != 'cancelado')`,
        ),
      )
      .orderBy(asc(sql`substr(${colaboradores.dataNascimento}, 9, 2)`), asc(colaboradores.nome));
    if (!pendentes.length) return { reservados: 0, semKit: 0 };

    // kits livres por unidade, mais antigos primeiro (FIFO)
    const livres = new Map<number, number[]>();
    const emEstoque = await tx
      .select({ id: kits.id, unidadeId: kits.unidadeId })
      .from(kits)
      .where(eq(kits.status, "em_estoque"))
      .orderBy(asc(kits.id));
    for (const k of emEstoque) livres.set(k.unidadeId, [...(livres.get(k.unidadeId) ?? []), k.id]);

    const escolhidos = pendentes.flatMap((c) => {
      const kitId = c.unidadeId == null ? undefined : livres.get(c.unidadeId)?.shift();
      return kitId == null ? [] : [{ colaboradorId: c.id, kitId }];
    });

    for (let i = 0; i < escolhidos.length; i += LOTE) {
      const parte = escolhidos.slice(i, i + LOTE);
      await tx.update(kits).set({ status: "reservado" }).where(inArray(kits.id, parte.map((e) => e.kitId)));
      const criadas = await tx
        .insert(atribuicoes)
        .values(parte.map((e) => ({ ...e, anoAniversario: ano, status: "reservado" as const })))
        .returning({ id: atribuicoes.id, kitId: atribuicoes.kitId });
      await registrarMovimentacao(
        tx,
        criadas.map((a) => ({ tipo: "reserva" as const, kitId: a.kitId, atribuicaoId: a.id, usuario, detalhe: "reserva em lote" })),
      );
    }
    return { reservados: escolhidos.length, semKit: pendentes.length - escolhidos.length };
  });
}
