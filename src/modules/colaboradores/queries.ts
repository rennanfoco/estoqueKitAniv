import type { Db } from "@/db";
import { aniversarioEm, carregarBase, indiceDe, periodoDaData, temDireito } from "@/modules/estoque";

/** entregue: o aniversário chegou; sem_direito: desligado antes (ou admitido depois); fora: antes do controle. */
export type SituacaoKit = "entregue" | "a_receber" | "sem_direito" | "fora";

export interface Aniversariante {
  id: number;
  nome: string;
  dia: string;
  status: "ativo" | "desligado";
  unidadeId: number | null;
  unidade: string | null;
  kit: SituacaoKit;
}

/**
 * Colaboradores que fazem aniversário em `mes` (1-12), com a situação do kit em `ano`.
 * Desligado só aparece até o fim do mês do desligamento. O registro continua no banco, porque quem já
 * recebeu o kit precisa seguir contando na sobra e falta.
 */
export async function aniversariantesDoMes(db: Db, mes: number, ano: number, hoje?: string): Promise<Aniversariante[]> {
  const base = await carregarBase(db, hoje);
  const nomes = new Map(base.unidades.map((u) => [u.id, u.nome]));
  return base.colaboradores
    .filter((c) => Number(c.dataNascimento.slice(5, 7)) === mes)
    .filter((c) => c.status !== "desligado" || (c.dataDesligamento ?? "").slice(0, 7) >= base.hoje.slice(0, 7))
    .map((c) => {
      const data = aniversarioEm(c.dataNascimento, ano);
      const kit: SituacaoKit =
        indiceDe(periodoDaData(data)) < base.inicio ? "fora"
        : !temDireito(c, data) ? "sem_direito"
        : data <= base.hoje ? "entregue" : "a_receber";
      return {
        id: c.id, nome: c.nome, dia: c.dataNascimento.slice(8), status: c.status, unidadeId: c.unidadeId,
        unidade: c.unidadeId ? (nomes.get(c.unidadeId) ?? null) : null, kit,
      };
    })
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.nome.localeCompare(b.nome));
}
