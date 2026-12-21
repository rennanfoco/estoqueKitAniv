import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db, Tx } from "@/db";
import { atribuicoes, colaboradores, kits } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

export interface OpcoesReserva {
  /** Permite usar kit de outra unidade (sobra que exigirá transferência física). */
  permitirOutraUnidade?: boolean;
  usuario?: string;
}

/**
 * Reserva um kit para o aniversariante do ano (FIFO), preferindo a unidade do colaborador.
 * Retorna o id da atribuição ou null se não houver kit disponível.
 */
export function reservarKit(db: Db, colaboradorId: number, ano: number, opts: OpcoesReserva = {}): number | null {
  return db.transaction((tx) => {
    const [colab] = tx.select().from(colaboradores).where(eq(colaboradores.id, colaboradorId)).all();
    if (!colab) throw new Error("Colaborador não encontrado");
    if (colab.status !== "ativo") throw new Error("Colaborador desligado não recebe kit");

    const jaTem = tx
      .select({ id: atribuicoes.id })
      .from(atribuicoes)
      .where(
        and(
          eq(atribuicoes.colaboradorId, colaboradorId),
          eq(atribuicoes.anoAniversario, ano),
          inArray(atribuicoes.status, ["reservado", "entregue"]),
        ),
      )
      .all();
    if (jaTem.length) throw new Error("Colaborador já possui kit neste ano");

    const proximoKit = (apenasDaUnidade: boolean) =>
      tx
        .select({ id: kits.id, unidadeId: kits.unidadeId })
        .from(kits)
        .where(
          and(
            eq(kits.status, "em_estoque"),
            apenasDaUnidade && colab.unidadeId != null ? eq(kits.unidadeId, colab.unidadeId) : undefined,
          ),
        )
        .orderBy(asc(kits.id))
        .limit(1)
        .all()[0];

    const kit = proximoKit(true) ?? (opts.permitirOutraUnidade ? proximoKit(false) : undefined);
    if (!kit) return null;

    tx.update(kits).set({ status: "reservado" }).where(eq(kits.id, kit.id)).run();
    const [atr] = tx
      .insert(atribuicoes)
      .values({ colaboradorId, anoAniversario: ano, kitId: kit.id, status: "reservado" })
      .returning({ id: atribuicoes.id })
      .all();
    const transferido = colab.unidadeId != null && kit.unidadeId !== colab.unidadeId;
    registrarMovimentacao(tx, {
      tipo: "reserva", kitId: kit.id, atribuicaoId: atr.id, usuario: opts.usuario,
      detalhe: transferido ? "kit de outra unidade (requer transferência)" : null,
    });
    return atr.id;
  });
}

export function entregarKit(db: Db, atribuicaoId: number, usuario: string, quando = new Date().toISOString()): void {
  db.transaction((tx) => {
    const [a] = tx.select().from(atribuicoes).where(eq(atribuicoes.id, atribuicaoId)).all();
    if (!a || a.status !== "reservado") throw new Error("Atribuição não está reservada");
    tx.update(atribuicoes).set({ status: "entregue", entregueEm: quando, entreguePor: usuario }).where(eq(atribuicoes.id, a.id)).run();
    tx.update(kits).set({ status: "entregue" }).where(eq(kits.id, a.kitId)).run();
    registrarMovimentacao(tx, { tipo: "entrega", kitId: a.kitId, atribuicaoId: a.id, usuario });
  });
}

/**
 * Núcleo da liberação, para uso dentro de uma transação já aberta (ex.: sincronização com o RH).
 * Cancela reservas pendentes e devolve os kits ao estoque. Kit já entregue nunca volta.
 */
export function liberarKitsDoColaborador(tx: Tx, colaboradorId: number, usuario: string): number[] {
  const pendentes = tx
    .select()
    .from(atribuicoes)
    .where(and(eq(atribuicoes.colaboradorId, colaboradorId), eq(atribuicoes.status, "reservado")))
    .all();
  for (const a of pendentes) {
    tx.update(atribuicoes).set({ status: "cancelado", motivoCancelamento: "desligamento" }).where(eq(atribuicoes.id, a.id)).run();
    tx.update(kits).set({ status: "em_estoque" }).where(eq(kits.id, a.kitId)).run();
    registrarMovimentacao(tx, { tipo: "liberacao", kitId: a.kitId, atribuicaoId: a.id, usuario, detalhe: "desligamento" });
  }
  return pendentes.map((a) => a.kitId);
}

/** Desligamento: libera os kits reservados do colaborador (em transação própria). */
export function liberarPorDesligamento(db: Db, colaboradorId: number, usuario = "sync"): number[] {
  return db.transaction((tx) => liberarKitsDoColaborador(tx, colaboradorId, usuario));
}
