import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { colaboradores, unidades } from "@/db/schema";
import { hojeIso } from "@/shared/format";

export interface ProximoAniversariante {
  id: number;
  nome: string;
  unidade: string | null;
  /** AAAA-MM-DD do aniversário dentro da janela. */
  data: string;
}

/** Datas da janela (hoje incluso) indexadas por "MM-DD"; trata virada de ano e 29/02 em ano comum. */
export function datasDaJanela(hoje: string, dias: number): Map<string, string> {
  const janela = new Map<string, string>();
  const inicio = Date.parse(`${hoje}T00:00:00Z`);
  for (let i = 0; i <= dias; i++) {
    const data = new Date(inicio + i * 86_400_000).toISOString().slice(0, 10);
    janela.set(data.slice(5), data);
    const ano = Number(data.slice(0, 4));
    const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
    if (data.slice(5) === "02-28" && !bissexto) janela.set("02-29", data);
  }
  return janela;
}

/** Colaboradores ativos que fazem aniversário nos próximos `dias`, em ordem de data. */
export async function proximosAniversariantes(db: Db, dias = 15, hoje = hojeIso()): Promise<ProximoAniversariante[]> {
  const janela = datasDaJanela(hoje, dias);
  const mesDia = sql<string>`substr(${colaboradores.dataNascimento}, 6, 5)`;
  const linhas = await db
    .select({ id: colaboradores.id, nome: colaboradores.nome, unidade: unidades.nome, mesDia })
    .from(colaboradores)
    .leftJoin(unidades, eq(colaboradores.unidadeId, unidades.id))
    .where(and(eq(colaboradores.status, "ativo"), inArray(mesDia, [...janela.keys()])));
  return linhas
    .map(({ mesDia: md, ...c }) => ({ ...c, data: janela.get(md)! }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.nome.localeCompare(b.nome));
}
