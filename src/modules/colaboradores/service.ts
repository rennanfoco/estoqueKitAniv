import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, unidades } from "@/db/schema";
import { hojeIso } from "@/shared/format";
import { parseColaboradoresCsv } from "./importacao-csv";

/** Desligamento manual. Se for antes do aniversário, o kit passa a contar como sobra. */
export async function desligarColaborador(db: Db, colaboradorId: number): Promise<void> {
  await db.update(colaboradores)
    .set({ status: "desligado", dataDesligamento: hojeIso() })
    .where(eq(colaboradores.id, colaboradorId));
}

/** Importa/atualiza colaboradores a partir de CSV (fallback até a integração com o RH). Retorna quantos linhas válidas. */
export async function importarColaboradoresCsv(db: Db, texto: string): Promise<number> {
  const porCodigo = new Map((await db.select().from(unidades)).map((u) => [u.codigo.toUpperCase(), u.id]));
  const linhas = parseColaboradoresCsv(texto);
  await db.transaction(async (tx) => {
    for (const c of linhas) {
    const unidadeId = porCodigo.get(c.unidade.toUpperCase()) ?? null;
    const dados = { nome: c.nome, dataNascimento: c.nascimento, unidadeId, area: c.area || null };
      await tx.insert(colaboradores).values({ idRh: c.idRh, ...dados })
        .onConflictDoUpdate({ target: colaboradores.idRh, set: dados });
    }
  });
  return linhas.length;
}
