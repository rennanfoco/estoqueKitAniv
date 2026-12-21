import type { Db } from "@/db";
import { kits, remessas } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

export interface NovaRemessa {
  semestre: string;
  dataRecebimento: string;
  valorUnitarioCentavos?: number;
  observacao?: string;
  itens: { unidadeId: number; quantidade: number }[];
  usuario?: string;
}

/** Entrada de estoque: cria um kit rastreável por unidade/quantidade. Retorna o id da remessa. */
export function registrarRemessa(db: Db, r: NovaRemessa): number {
  return db.transaction((tx) => {
    const [rem] = tx
      .insert(remessas)
      .values({
        semestre: r.semestre,
        dataRecebimento: r.dataRecebimento,
        valorUnitarioCentavos: r.valorUnitarioCentavos ?? 0,
        observacao: r.observacao,
      })
      .returning({ id: remessas.id })
      .all();
    for (const item of r.itens) {
      for (let i = 0; i < item.quantidade; i++) {
        const [kit] = tx.insert(kits).values({ remessaId: rem.id, unidadeId: item.unidadeId }).returning({ id: kits.id }).all();
        registrarMovimentacao(tx, { tipo: "entrada", kitId: kit.id, usuario: r.usuario, detalhe: r.semestre });
      }
    }
    return rem.id;
  });
}
