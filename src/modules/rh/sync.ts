import { count, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, syncLogs } from "@/db/schema";
import { criarResolvedorDeUnidades, type UnidadeResolvida } from "./resolver-unidade";
import type { RhColaborador, RhProvider } from "./types";
import { ALIASES_UNIDADES, type AliasUnidade } from "./unidades-aliases";

export interface ResultadoSync {
  criados: number;
  atualizados: number;
  desligados: number;
  unidadesDesconhecidas: string[];
}

type Existente = typeof colaboradores.$inferSelect;

const LOTE = 100;
const emLotes = <T>(itens: T[]): T[][] => Array.from({ length: Math.ceil(itens.length / LOTE) }, (_, i) => itens.slice(i * LOTE, (i + 1) * LOTE));

/** Campos que o RH controla. Unidade/centro de custo só entram se a unidade do RH é conhecida. */
function camposDoRh(c: RhColaborador, unidade: UnidadeResolvida | null) {
  return {
    nome: c.nome,
    dataNascimento: c.nascimento,
    dataAdmissao: c.admissao ?? null,
    status: c.desligado ? ("desligado" as const) : ("ativo" as const),
    dataDesligamento: c.desligamento ?? null,
    area: c.area ?? null,
    ...(unidade ? { unidadeId: unidade.unidadeId, centroCusto: unidade.centroCusto } : {}),
  };
}

const mudou = (atual: Existente, novos: Record<string, unknown>) =>
  Object.entries(novos).some(([k, v]) => atual[k as keyof Existente] !== v);

/**
 * Sincroniza colaboradores com o RH. Quem some do retorno NÃO é tratado como desligado (evita
 * contar sobra por falha da API); só vale a situação/data de desligamento informada pelo RH.
 *
 * Pensado para banco remoto (Turso): lê tudo de uma vez, compara em memória e grava só o que
 * mudou, em lotes; repetir a execução é seguro (idempotente).
 */
export async function sincronizarRh(
  db: Db,
  provider: RhProvider,
  aliasesUnidades: Record<string, AliasUnidade> = ALIASES_UNIDADES,
): Promise<ResultadoSync> {
  const [log] = await db.insert(syncLogs).values({}).returning({ id: syncLogs.id });
  try {
    // se o RH repetir uma matrícula, vale a última ocorrência
    const lista = [...new Map((await provider.listarColaboradores()).map((c) => [c.idRh, c])).values()];
    const [resolverUnidade, existentes] = await Promise.all([
      criarResolvedorDeUnidades(db, aliasesUnidades),
      db.select().from(colaboradores),
    ]);
    const porIdRh = new Map(existentes.map((e) => [e.idRh, e]));

    const r: ResultadoSync = { criados: 0, atualizados: 0, desligados: 0, unidadesDesconhecidas: [] };
    const desconhecidas = new Set<string>();
    const agora = new Date().toISOString();
    const novos: (typeof colaboradores.$inferInsert)[] = [];
    const alteracoes: { id: number; campos: ReturnType<typeof camposDoRh> }[] = [];

    for (const c of lista) {
      const unidade = c.unidade ? resolverUnidade(c.unidade, c.centroCusto ?? null) : null;
      if (c.unidade && !unidade) desconhecidas.add(c.unidade);

      const campos = camposDoRh(c, unidade);
      const atual = porIdRh.get(c.idRh);
      // Só entra quem está ativo. Desligado só atualiza quem já estava no site.
      if (!atual && c.desligado) continue;
      // O Beehome não informa a data do desligamento (vem a de hoje): vale a do dia em que foi percebido,
      // senão o desligado "renasceria" no mês atual a cada sincronização.
      if (c.desligado && atual?.status === "desligado" && atual.dataDesligamento) campos.dataDesligamento = atual.dataDesligamento;
      if (!atual) {
        r.criados++;
        novos.push({ idRh: c.idRh, ...campos, atualizadoEm: agora });
      } else {
        r.atualizados++;
        if (mudou(atual, campos)) alteracoes.push({ id: atual.id, campos });
      }
      if (c.desligado && atual?.status !== "desligado") r.desligados++;
    }

    // grava novos e alterados, em lotes (um comando por lote)
    for (const lote of emLotes(novos)) await db.insert(colaboradores).values(lote);
    for (const lote of emLotes(alteracoes)) {
      const [primeiro, ...resto] = lote.map((a) =>
        db.update(colaboradores).set({ ...a.campos, atualizadoEm: agora }).where(eq(colaboradores.id, a.id)),
      );
      await db.batch([primeiro, ...resto]);
    }

    r.unidadesDesconhecidas = [...desconhecidas];
    const [{ ativos }] = await db.select({ ativos: count() }).from(colaboradores).where(eq(colaboradores.status, "ativo"));
    await db.update(syncLogs).set({
      finalizadoEm: new Date().toISOString(), status: "ok",
      criados: r.criados, ativos, desligados: r.desligados,
      erro: desconhecidas.size ? `Unidades não cadastradas: ${[...desconhecidas].join(", ")}` : null,
    }).where(eq(syncLogs.id, log.id));
    return r;
  } catch (e) {
    await db.update(syncLogs).set({
      finalizadoEm: new Date().toISOString(), status: "erro", erro: e instanceof Error ? e.message : String(e),
    }).where(eq(syncLogs.id, log.id));
    throw e;
  }
}
