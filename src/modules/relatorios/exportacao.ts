import type { Db } from "@/db";
import { toCsv } from "@/shared/csv";
import { nomesDasUnidades, saldoPorUnidade } from "@/modules/estoque";
import { economiaDesligamentos, entregas, resumoPorRemessa } from "./queries";

export const TIPOS_EXPORTACAO = ["entregas", "saldo", "semestres", "economia"] as const;
export type TipoExportacao = (typeof TIPOS_EXPORTACAO)[number];

export const ehTipoExportacao = (v: string | null): v is TipoExportacao => TIPOS_EXPORTACAO.includes(v as TipoExportacao);

/** Gera o CSV (e o nome base do arquivo) de cada relatório exportável. */
export async function gerarCsv(db: Db, tipo: TipoExportacao): Promise<{ nome: string; csv: string }> {
  switch (tipo) {
    case "entregas":
      return {
        nome: "entregas",
        csv: toCsv(["Colaborador", "Matrícula", "Unidade", "Centro de custo", "Ano", "Entregue em", "Entregue por"],
          (await entregas(db)).map((e) => [e.colaborador, e.idRh, e.unidade, e.centroCusto, e.ano, e.entregueEm, e.entreguePor])),
      };
    case "saldo": {
      const nomes = await nomesDasUnidades(db);
      return {
        nome: "saldo-por-unidade",
        csv: toCsv(["Unidade", "Em estoque", "Reservado", "Entregue", "Baixado"],
          (await saldoPorUnidade(db)).map((s) => [nomes.get(s.unidadeId) ?? "", s.emEstoque, s.reservado, s.entregue, s.baixado])),
      };
    }
    case "semestres":
      return {
        nome: "resumo-por-semestre",
        csv: toCsv(["Semestre", "Recebidos", "Em estoque", "Reservados", "Entregues", "Baixados"],
          (await resumoPorRemessa(db)).map((r) => [r.semestre, r.recebidos, r.emEstoque, r.reservados, r.entregues, r.baixados])),
      };
    case "economia": {
      const e = await economiaDesligamentos(db);
      return {
        nome: "economia-desligamentos",
        csv: toCsv(["Liberados por desligamento", "Reaproveitados", "Valor reaproveitado (R$)"],
          [[e.liberados, e.reaproveitados, (e.valorReaproveitadoCentavos / 100).toFixed(2).replace(".", ",")]]),
      };
    }
  }
}
