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
export async function registrarRemessa(db: Db, r: NovaRemessa): Promise<number> {
  return db.transaction(async (tx) => {
    const [rem] = await tx
      .insert(remessas)
      .values({
        semestre: r.semestre,
        dataRecebimento: r.dataRecebimento,
        valorUnitarioCentavos: r.valorUnitarioCentavos ?? 0,
        observacao: r.observacao,
      })
      .returning({ id: remessas.id });

    // em lotes: uma ida ao banco por 100 kits, e não uma por kit
    const novos = r.itens.flatMap((item) =>
      Array.from({ length: item.quantidade }, () => ({ remessaId: rem.id, unidadeId: item.unidadeId })),
    );
    for (let i = 0; i < novos.length; i += 100) {
      const criados = await tx.insert(kits).values(novos.slice(i, i + 100)).returning({ id: kits.id });
      await registrarMovimentacao(
        tx,
        criados.map((k) => ({ tipo: "entrada" as const, kitId: k.id, usuario: r.usuario, detalhe: r.semestre })),
      );
    }
    return rem.id;
  });
}
