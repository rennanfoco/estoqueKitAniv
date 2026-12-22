import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, syncLogs } from "@/db/schema";
import { liberarKitsDoColaborador } from "@/modules/estoque";
import { criarResolvedorDeUnidades, type UnidadeResolvida } from "./resolver-unidade";
import type { RhColaborador, RhProvider } from "./types";
import { ALIASES_UNIDADES, type AliasUnidade } from "./unidades-aliases";

export interface ResultadoSync {
  criados: number;
  atualizados: number;
  desligados: number;
  kitsLiberados: number;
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
 * liberar kits por falha da API); só vale a situação/data de desligamento informada pelo RH.
 *
 * Pensado para banco remoto (Turso): lê tudo de uma vez, compara em memória e grava só o que
 * mudou, em lotes. Os kits dos desligados são liberados ANTES de marcar o desligamento, então uma
 * falha no meio é corrigida na próxima execução (idempotente).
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

    const r: ResultadoSync = { criados: 0, atualizados: 0, desligados: 0, kitsLiberados: 0, unidadesDesconhecidas: [] };
    const desconhecidas = new Set<string>();
    const agora = new Date().toISOString();
    const novos: (typeof colaboradores.$inferInsert)[] = [];
    const alteracoes: { id: number; campos: ReturnType<typeof camposDoRh> }[] = [];
    const aLiberar: number[] = [];

    for (const c of lista) {
      const unidade = c.unidade ? resolverUnidade(c.unidade, c.centroCusto ?? null) : null;
      if (c.unidade && !unidade) desconhecidas.add(c.unidade);

      const campos = camposDoRh(c, unidade);
      const atual = porIdRh.get(c.idRh);
      if (!atual) {
        r.criados++;
        novos.push({ idRh: c.idRh, ...campos, atualizadoEm: agora });
      } else {
        r.atualizados++;
        if (mudou(atual, campos)) alteracoes.push({ id: atual.id, campos });
        if (c.desligado && atual.status !== "desligado") aLiberar.push(atual.id);
      }
      if (c.desligado && atual?.status !== "desligado") r.desligados++;
    }

    // 1) devolve ao estoque os kits de quem acabou de ser desligado
    for (const id of aLiberar) {
      r.kitsLiberados += (await db.transaction((tx) => liberarKitsDoColaborador(tx, id, "sync"))).length;
    }
    // 2) grava novos e alterados, em lotes (um comando por lote)
    for (const lote of emLotes(novos)) await db.insert(colaboradores).values(lote);
    for (const lote of emLotes(alteracoes)) {
      const [primeiro, ...resto] = lote.map((a) =>
        db.update(colaboradores).set({ ...a.campos, atualizadoEm: agora }).where(eq(colaboradores.id, a.id)),
      );
      await db.batch([primeiro, ...resto]);
    }

    r.unidadesDesconhecidas = [...desconhecidas];
    await db.update(syncLogs).set({
      finalizadoEm: new Date().toISOString(), status: "ok",
      criados: r.criados, atualizados: r.atualizados, desligados: r.desligados,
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
