import { eq } from "drizzle-orm";
import type { Db, Tx } from "@/db";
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

/** Cria ou atualiza o colaborador. Retorna o id e o status anterior (undefined se novo). */
function upsertColaborador(tx: Tx, c: RhColaborador, unidade: UnidadeResolvida | null) {
  const dados = {
    nome: c.nome,
    dataNascimento: c.nascimento,
    dataAdmissao: c.admissao ?? null,
    status: c.desligado ? ("desligado" as const) : ("ativo" as const),
    dataDesligamento: c.desligamento ?? null,
    area: c.area ?? null,
    atualizadoEm: new Date().toISOString(),
  };
  const [atual] = tx.select().from(colaboradores).where(eq(colaboradores.idRh, c.idRh)).all();
  if (!atual) {
    const [novo] = tx
      .insert(colaboradores)
      .values({ idRh: c.idRh, ...dados, unidadeId: unidade?.unidadeId ?? null, centroCusto: unidade?.centroCusto ?? null })
      .returning({ id: colaboradores.id })
      .all();
    return { id: novo.id, statusAnterior: undefined };
  }
  // Unidade que ainda não cadastramos: mantém unidade e centro de custo já conhecidos.
  const local = unidade ? { unidadeId: unidade.unidadeId, centroCusto: unidade.centroCusto } : {};
  tx.update(colaboradores).set({ ...dados, ...local }).where(eq(colaboradores.id, atual.id)).run();
  return { id: atual.id, statusAnterior: atual.status };
}

/**
 * Sincroniza colaboradores com o RH. Quem some do retorno NÃO é tratado como desligado (evita
 * liberar kits por falha da API); só vale a situação/data de desligamento informada pelo RH.
 */
export async function sincronizarRh(
  db: Db,
  provider: RhProvider,
  aliasesUnidades: Record<string, AliasUnidade> = ALIASES_UNIDADES,
): Promise<ResultadoSync> {
  const [log] = db.insert(syncLogs).values({}).returning({ id: syncLogs.id }).all();
  try {
    const lista = await provider.listarColaboradores();
    const resolverUnidade = criarResolvedorDeUnidades(db, aliasesUnidades);
    const r: ResultadoSync = { criados: 0, atualizados: 0, desligados: 0, kitsLiberados: 0, unidadesDesconhecidas: [] };
    const desconhecidas = new Set<string>();

    db.transaction((tx) => {
      for (const c of lista) {
        const unidade = c.unidade ? resolverUnidade(c.unidade, c.centroCusto ?? null) : null;
        if (c.unidade && !unidade) desconhecidas.add(c.unidade);

        const { id, statusAnterior } = upsertColaborador(tx, c, unidade);
        if (statusAnterior === undefined) r.criados++; else r.atualizados++;

        if (c.desligado && statusAnterior !== "desligado") {
          r.desligados++;
          r.kitsLiberados += liberarKitsDoColaborador(tx, id, "sync").length;
        }
      }
    });

    r.unidadesDesconhecidas = [...desconhecidas];
    db.update(syncLogs).set({
      finalizadoEm: new Date().toISOString(), status: "ok",
      criados: r.criados, atualizados: r.atualizados, desligados: r.desligados,
      erro: desconhecidas.size ? `Unidades não cadastradas: ${[...desconhecidas].join(", ")}` : null,
    }).where(eq(syncLogs.id, log.id)).run();
    return r;
  } catch (e) {
    db.update(syncLogs).set({
      finalizadoEm: new Date().toISOString(), status: "erro", erro: e instanceof Error ? e.message : String(e),
    }).where(eq(syncLogs.id, log.id)).run();
    throw e;
  }
}
