import type { Db } from "@/db";
import { toCsv } from "@/shared/csv";
import { carregarBase, doIndice, estoqueHoje, previsaoPorUnidade, rotulo } from "@/modules/estoque";
import { economiaDesligamentos, entregas, resumoPorSemestre } from "./queries";

export const TIPOS_EXPORTACAO = ["entregas", "saldo", "semestres", "economia"] as const;
export type TipoExportacao = (typeof TIPOS_EXPORTACAO)[number];

export const ehTipoExportacao = (v: string | null): v is TipoExportacao => TIPOS_EXPORTACAO.includes(v as TipoExportacao);

/** Gera o CSV (e o nome base do arquivo) de cada relatório exportável. */
export async function gerarCsv(db: Db, tipo: TipoExportacao): Promise<{ nome: string; csv: string }> {
  switch (tipo) {
    case "entregas":
      return {
        nome: "entregas",
        csv: toCsv(["Colaborador", "Matrícula", "Unidade", "Centro de custo", "Aniversário"],
          (await entregas(db)).map((e) => [e.colaborador, e.idRh, e.unidade, e.centroCusto, e.data])),
      };
    case "saldo": {
      const base = await carregarBase(db);
      const hoje = estoqueHoje(base);
      return {
        nome: `sobra-e-falta-${rotulo(doIndice(base.foco))}`,
        csv: toCsv(["Unidade", "Em estoque hoje", "Kits para o semestre", "Aniversariantes", "Já entregues", "Sobra", "Falta"],
          previsaoPorUnidade(base, base.foco).map((l) => [
            l.unidade, l.unidadeId == null ? 0 : (hoje.get(l.unidadeId)?.quantidade ?? 0), l.temos, l.aniversariantes,
            l.entregues, Math.max(0, l.saldo), Math.max(0, -l.saldo),
          ])),
      };
    }
    case "semestres":
      return {
        nome: "resumo-por-semestre",
        csv: toCsv(["Semestre", "Kits novos", "Aniversariantes", "Já entregues", "Sobra", "Falta"],
          (await resumoPorSemestre(db)).map((r) => [r.semestre, r.kitsNovos, r.aniversariantes, r.entregues, r.sobra, r.falta])),
      };
    case "economia": {
      const e = await economiaDesligamentos(db);
      return {
        nome: "economia-desligamentos",
        csv: toCsv(["Kits que sobraram por desligamento", "Valor (R$)"],
          [[e.sobraram, (e.valorCentavos / 100).toFixed(2).replace(".", ",")]]),
      };
    }
  }
}
