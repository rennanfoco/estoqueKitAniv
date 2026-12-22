import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, unidades } from "@/db/schema";

export const TIPOS_UNIDADE = ["matriz", "loja", "outro"] as const;
export type TipoUnidade = (typeof TIPOS_UNIDADE)[number];
export const ehTipoUnidade = (v: string): v is TipoUnidade => TIPOS_UNIDADE.includes(v as TipoUnidade);

/**
 * Edita nome e tipo. O código não muda: é por ele que os nomes vindos do RH são mapeados
 * (ver modules/rh/unidades-aliases.ts). Só Matriz tem centro de custo, então ao deixar de ser
 * Matriz ele é limpo; ao virar Matriz, é preenchido no próximo sync.
 */
export async function editarUnidade(db: Db, id: number, nome: string, tipo: TipoUnidade): Promise<void> {
  if (!nome.trim()) return;
  await db.transaction(async (tx) => {
    await tx.update(unidades).set({ nome: nome.trim(), tipo }).where(eq(unidades.id, id));
    if (tipo !== "matriz") await tx.update(colaboradores).set({ centroCusto: null }).where(eq(colaboradores.unidadeId, id));
  });
}
