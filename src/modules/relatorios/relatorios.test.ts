import { beforeEach, describe, expect, it } from "vitest";
import { schema, type Db } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { entregarKit, liberarPorDesligamento, registrarRemessa, reservarKit } from "@/modules/estoque";
import { economiaDesligamentos, entregas, rateioPorCentroDeCusto, resumoPorRemessa, ultimosLiberados } from "./queries";

describe("relatórios", () => {
  let db: Db;
  beforeEach(async () => {
    db = await criarDbDeTeste();
  });

  const novaUnidade = async (codigo: string, nome: string, tipo: "matriz" | "loja" | "outro" = "loja") =>
    (await primeiro(db.insert(schema.unidades).values({ codigo, nome, tipo }).returning())).id;
  const novoColab = async (idRh: string, unidadeId: number, centroCusto: string | null = null, dataNascimento = "1990-01-01") =>
    (await primeiro(db.insert(schema.colaboradores).values({ idRh, nome: idRh, dataNascimento, unidadeId, centroCusto }).returning())).id;

  it("conta liberados/reaproveitados, entregas e semestres", async () => {
    const u = await novaUnidade("A", "A");
    await registrarRemessa(db, { semestre: "2026-S2", dataRecebimento: "2026-07-01", valorUnitarioCentavos: 4890, itens: [{ unidadeId: u, quantidade: 1 }] });
    const a = await novoColab("a", u), b = await novoColab("b", u);

    await reservarKit(db, a, 2026);
    await liberarPorDesligamento(db, a);
    expect(await economiaDesligamentos(db)).toEqual({ liberados: 1, reaproveitados: 0, valorReaproveitadoCentavos: 0 });

    expect(await ultimosLiberados(db)).toMatchObject([{ unidade: "A", reaproveitado: false }]);

    const atr = (await reservarKit(db, b, 2026))!;
    expect(await ultimosLiberados(db)).toMatchObject([{ unidade: "A", reaproveitado: true }]);
    await entregarKit(db, atr, "rh");
    expect(await economiaDesligamentos(db)).toEqual({ liberados: 1, reaproveitados: 1, valorReaproveitadoCentavos: 4890 });
    expect(await entregas(db, 2026)).toHaveLength(1);
    expect(await resumoPorRemessa(db)).toEqual([{ semestre: "2026-S2", recebidos: 1, emEstoque: 0, reservados: 0, entregues: 1, baixados: 0 }]);
  });

  it("rateio: Matriz por centro de custo, loja pelo nome da loja, com custo", async () => {
    const matriz = await novaUnidade("MATRIZ", "Matriz", "matriz");
    const loja = await novaUnidade("REC", "Loja REC");
    await registrarRemessa(db, {
      semestre: "2027-S1", dataRecebimento: "2026-12-01", valorUnitarioCentavos: 5000,
      itens: [{ unidadeId: matriz, quantidade: 3 }, { unidadeId: loja, quantidade: 1 }],
    });
    for (const [id, u, cc] of [["a", matriz, "Duo"], ["b", matriz, "Duo"], ["c", matriz, "Jurídico"], ["d", loja, null]] as const) {
      await entregarKit(db, (await reservarKit(db, await novoColab(id, u, cc, "0000-01-10"), 2027))!, "rh");
    }
    expect(await rateioPorCentroDeCusto(db, 2027)).toEqual([
      { centroDeCusto: "Duo", total: 2, valorCentavos: 10000 },
      { centroDeCusto: "Jurídico", total: 1, valorCentavos: 5000 },
      { centroDeCusto: "Loja REC", total: 1, valorCentavos: 5000 },
    ]);
  });
});
