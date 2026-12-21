import { and, asc, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { atribuicoes, colaboradores } from "@/db/schema";
import { nomesDasUnidades } from "@/modules/estoque";

export interface Aniversariante {
  id: number;
  nome: string;
  dia: string;
  status: "ativo" | "desligado";
  unidade: string | null;
  /** Kit do ano (reservado/entregue); null se ainda não tem. */
  atribuicao: { id: number; status: "reservado" | "entregue" } | null;
}

/** Colaboradores que fazem aniversário em `mes` (1-12), com a situação do kit em `ano`. */
export function aniversariantesDoMes(db: Db, mes: number, ano: number): Aniversariante[] {
  const mm = String(mes).padStart(2, "0");
  const nomes = nomesDasUnidades(db);
  const doMes = db.select().from(colaboradores)
    .where(sql`substr(${colaboradores.dataNascimento}, 6, 2) = ${mm}`)
    .orderBy(asc(sql`substr(${colaboradores.dataNascimento}, 9, 2)`), asc(colaboradores.nome)).all();
  const atribuicoesDoAno = new Map(
    db.select().from(atribuicoes)
      .where(and(eq(atribuicoes.anoAniversario, ano), ne(atribuicoes.status, "cancelado"))).all()
      .map((a) => [a.colaboradorId, a]),
  );
  return doMes.map((c) => {
    const a = atribuicoesDoAno.get(c.id);
    return {
      id: c.id,
      nome: c.nome,
      dia: c.dataNascimento.slice(8),
      status: c.status,
      unidade: c.unidadeId ? (nomes.get(c.unidadeId) ?? null) : null,
      atribuicao: a && a.status !== "cancelado" ? { id: a.id, status: a.status } : null,
    };
  });
}
