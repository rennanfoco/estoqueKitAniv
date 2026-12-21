import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, unidades } from "@/db/schema";
import { hojeIso } from "@/shared/format";
import { liberarPorDesligamento } from "@/modules/estoque";
import { parseColaboradoresCsv } from "./importacao-csv";

/** Desligamento manual: marca o colaborador e devolve ao estoque os kits reservados para ele. */
export function desligarColaborador(db: Db, colaboradorId: number, usuario: string): number[] {
  db.update(colaboradores)
    .set({ status: "desligado", dataDesligamento: hojeIso() })
    .where(eq(colaboradores.id, colaboradorId))
    .run();
  return liberarPorDesligamento(db, colaboradorId, usuario);
}

/** Importa/atualiza colaboradores a partir de CSV (fallback até a integração com o RH). Retorna quantos linhas válidas. */
export function importarColaboradoresCsv(db: Db, texto: string): number {
  const porCodigo = new Map(db.select().from(unidades).all().map((u) => [u.codigo.toUpperCase(), u.id]));
  const linhas = parseColaboradoresCsv(texto);
  for (const c of linhas) {
    const unidadeId = porCodigo.get(c.unidade.toUpperCase()) ?? null;
    const dados = { nome: c.nome, dataNascimento: c.nascimento, unidadeId, area: c.area || null };
    db.insert(colaboradores).values({ idRh: c.idRh, ...dados })
      .onConflictDoUpdate({ target: colaboradores.idRh, set: dados }).run();
  }
  return linhas.length;
}
