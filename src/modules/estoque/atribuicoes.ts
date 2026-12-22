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
export async function reservarKit(db: Db, colaboradorId: number, ano: number, opts: OpcoesReserva = {}): Promise<number | null> {
  return db.transaction(async (tx) => {
    const [colab] = await tx.select().from(colaboradores).where(eq(colaboradores.id, colaboradorId));
    if (!colab) throw new Error("Colaborador não encontrado");
    if (colab.status !== "ativo") throw new Error("Colaborador desligado não recebe kit");

    const jaTem = await tx
      .select({ id: atribuicoes.id })
      .from(atribuicoes)
      .where(
        and(
          eq(atribuicoes.colaboradorId, colaboradorId),
          eq(atribuicoes.anoAniversario, ano),
          inArray(atribuicoes.status, ["reservado", "entregue"]),
        ),
      );
    if (jaTem.length) throw new Error("Colaborador já possui kit neste ano");

    const proximoKit = async (apenasDaUnidade: boolean) =>
      (await tx
        .select({ id: kits.id, unidadeId: kits.unidadeId })
        .from(kits)
        .where(
          and(
            eq(kits.status, "em_estoque"),
            apenasDaUnidade && colab.unidadeId != null ? eq(kits.unidadeId, colab.unidadeId) : undefined,
          ),
        )
        .orderBy(asc(kits.id))
        .limit(1))[0];

    const kit = (await proximoKit(true)) ?? (opts.permitirOutraUnidade ? await proximoKit(false) : undefined);
    if (!kit) return null;

    await tx.update(kits).set({ status: "reservado" }).where(eq(kits.id, kit.id));
    const [atr] = await tx
      .insert(atribuicoes)
      .values({ colaboradorId, anoAniversario: ano, kitId: kit.id, status: "reservado" })
      .returning({ id: atribuicoes.id });
    const transferido = colab.unidadeId != null && kit.unidadeId !== colab.unidadeId;
    await registrarMovimentacao(tx, {
      tipo: "reserva", kitId: kit.id, atribuicaoId: atr.id, usuario: opts.usuario,
      detalhe: transferido ? "kit de outra unidade (requer transferência)" : null,
    });
    return atr.id;
  });
}

export async function entregarKit(db: Db, atribuicaoId: number, usuario: string, quando = new Date().toISOString()): Promise<void> {
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(atribuicoes).where(eq(atribuicoes.id, atribuicaoId));
    if (!a || a.status !== "reservado") throw new Error("Atribuição não está reservada");
    await tx.update(atribuicoes).set({ status: "entregue", entregueEm: quando, entreguePor: usuario }).where(eq(atribuicoes.id, a.id));
    await tx.update(kits).set({ status: "entregue" }).where(eq(kits.id, a.kitId));
    await registrarMovimentacao(tx, { tipo: "entrega", kitId: a.kitId, atribuicaoId: a.id, usuario });
  });
}

/**
 * Cancela uma reserva feita por engano e devolve o kit ao estoque. Usa o tipo "cancelamento" (e não
 * "liberacao") para não contar como economia por desligamento.
 */
export async function cancelarReserva(db: Db, atribuicaoId: number, usuario: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(atribuicoes).where(eq(atribuicoes.id, atribuicaoId));
    if (!a || a.status !== "reservado") throw new Error("Atribuição não está reservada");
    await tx.update(atribuicoes).set({ status: "cancelado", motivoCancelamento: "cancelamento manual" }).where(eq(atribuicoes.id, a.id));
    await tx.update(kits).set({ status: "em_estoque" }).where(eq(kits.id, a.kitId));
    await registrarMovimentacao(tx, { tipo: "cancelamento", kitId: a.kitId, atribuicaoId: a.id, usuario });
  });
}

/**
 * Desfaz uma entrega marcada por engano: volta para "reservado". Se o colaborador já foi desligado,
 * não há para quem reservar, então a atribuição é cancelada e o kit volta direto ao estoque.
 */
export async function desfazerEntrega(db: Db, atribuicaoId: number, usuario: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(atribuicoes).where(eq(atribuicoes.id, atribuicaoId));
    if (!a || a.status !== "entregue") throw new Error("Atribuição não está entregue");
    const [colab] = await tx.select().from(colaboradores).where(eq(colaboradores.id, a.colaboradorId));
    const desligado = colab?.status === "desligado";
    await tx
      .update(atribuicoes)
      .set({
        status: desligado ? "cancelado" : "reservado",
        motivoCancelamento: desligado ? "entrega desfeita (desligado)" : null,
        entregueEm: null,
        entreguePor: null,
      })
      .where(eq(atribuicoes.id, a.id));
    await tx.update(kits).set({ status: desligado ? "em_estoque" : "reservado" }).where(eq(kits.id, a.kitId));
    await registrarMovimentacao(tx, { tipo: "estorno", kitId: a.kitId, atribuicaoId: a.id, usuario, detalhe: "entrega desfeita" });
  });
}

/**
 * Núcleo da liberação, para uso dentro de uma transação já aberta (ex.: sincronização com o RH).
 * Cancela reservas pendentes e devolve os kits ao estoque. Kit já entregue nunca volta.
 */
export async function liberarKitsDoColaborador(tx: Tx, colaboradorId: number, usuario: string): Promise<number[]> {
  const pendentes = await tx
    .select()
    .from(atribuicoes)
    .where(and(eq(atribuicoes.colaboradorId, colaboradorId), eq(atribuicoes.status, "reservado")));
  for (const a of pendentes) {
    await tx.update(atribuicoes).set({ status: "cancelado", motivoCancelamento: "desligamento" }).where(eq(atribuicoes.id, a.id));
    await tx.update(kits).set({ status: "em_estoque" }).where(eq(kits.id, a.kitId));
    await registrarMovimentacao(tx, { tipo: "liberacao", kitId: a.kitId, atribuicaoId: a.id, usuario, detalhe: "desligamento" });
  }
  return pendentes.map((a) => a.kitId);
}

/** Desligamento: libera os kits reservados do colaborador (em transação própria). */
export async function liberarPorDesligamento(db: Db, colaboradorId: number, usuario = "sync"): Promise<number[]> {
  return db.transaction((tx) => liberarKitsDoColaborador(tx, colaboradorId, usuario));
}
