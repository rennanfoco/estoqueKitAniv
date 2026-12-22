import type { Db } from "@/db";
import { unidades } from "@/db/schema";
import type { AliasUnidade } from "./unidades-aliases";

export interface UnidadeResolvida {
  unidadeId: number;
  /** Centro de custo: só existe para Matriz (loja não tem). */
  centroCusto: string | null;
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();

/**
 * Traduz (unidade, centro de custo) como o RH envia para a unidade cadastrada aqui.
 * Casa por código, nome ou alias (sem acento/caixa): "Matriz" == MATRIZ, "Recife" -> REC.
 * Regra do modelo: loja não tem centro de custo; Matriz usa o do alias (Duo, Seminovos) ou o do RH.
 */
export async function criarResolvedorDeUnidades(db: Db, aliases: Record<string, AliasUnidade>) {
  const todas = await db.select().from(unidades);
  const porNome = new Map<string, (typeof todas)[number]>();
  for (const u of todas) {
    porNome.set(normalizar(u.codigo), u);
    porNome.set(normalizar(u.nome), u);
  }
  const porAlias = new Map<string, { unidade: (typeof todas)[number]; centroCusto: string | null }>();
  for (const [nomeRh, alvo] of Object.entries(aliases)) {
    const codigo = typeof alvo === "string" ? alvo : alvo.unidade;
    const unidade = porNome.get(normalizar(codigo));
    if (unidade) porAlias.set(normalizar(nomeRh), { unidade, centroCusto: typeof alvo === "string" ? null : alvo.centroCusto });
  }

  return (nomeRh: string, centroCustoRh: string | null): UnidadeResolvida | null => {
    const chave = normalizar(nomeRh);
    const alias = porAlias.get(chave);
    const unidade = alias?.unidade ?? porNome.get(chave);
    if (!unidade) return null;
    const centroCusto = unidade.tipo === "matriz" ? (alias?.centroCusto ?? centroCustoRh) : null;
    return { unidadeId: unidade.id, centroCusto };
  };
}
