import { beforeEach, describe, expect, it } from "vitest";
import { schema, type Db } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { registrarRemessa } from "@/modules/estoque";
import { economiaDesligamentos, entregas, rateioPorCentroDeCusto, resumoPorSemestre } from "./queries";

describe("relatórios", () => {
  let db: Db;
  beforeEach(async () => {
    db = await criarDbDeTeste();
  });

  const novaUnidade = async (codigo: string, nome: string, tipo: "matriz" | "loja" = "loja") =>
    (await primeiro(db.insert(schema.unidades).values({ codigo, nome, tipo }).returning())).id;
  const novoColab = (idRh: string, unidadeId: number, centroCusto: string | null = null, extra: Partial<typeof schema.colaboradores.$inferInsert> = {}) =>
    db.insert(schema.colaboradores).values({ idRh, nome: idRh, dataNascimento: "1990-01-10", unidadeId, centroCusto, ...extra });

  it("semestre e economia: só desligamento posterior ao pedido conta como sobra", async () => {
    const u = await novaUnidade("A", "A");
    await registrarRemessa(db, { semestre: "2027-S1", dataRecebimento: "2026-12-01", valorUnitarioCentavos: 4890, itens: [{ unidadeId: u, quantidade: 3 }] });
    await novoColab("ficou", u);
    await novoColab("saiu", u, null, { status: "desligado", dataDesligamento: "2026-12-20" });
    await novoColab("antigo", u, null, { status: "desligado", dataDesligamento: "2026-01-01" });

    expect(await economiaDesligamentos(db, "2027-02-01")).toEqual({ sobraram: 1, valorCentavos: 4890 });
    expect(await resumoPorSemestre(db, "2027-02-01")).toEqual([
      { semestre: "2027-S1", kitsNovos: 3, aniversariantes: 1, entregues: 1, sobra: 2, falta: 0 },
    ]);
    expect(await entregas(db, 2027, "2027-01-09")).toEqual([]);
    expect(await entregas(db, 2027, "2027-01-10")).toHaveLength(1);
  });

  it("rateio: Matriz por centro de custo, loja pelo nome da loja, com custo", async () => {
    const matriz = await novaUnidade("MATRIZ", "Matriz", "matriz");
    const loja = await novaUnidade("REC", "Loja REC");
    await registrarRemessa(db, {
      semestre: "2027-S1", dataRecebimento: "2026-12-01", valorUnitarioCentavos: 5000,
      itens: [{ unidadeId: matriz, quantidade: 3 }, { unidadeId: loja, quantidade: 1 }],
    });
    for (const [id, u, cc] of [["a", matriz, "Duo"], ["b", matriz, "Duo"], ["c", matriz, "Jurídico"], ["d", loja, null]] as const) {
      await novoColab(id, u, cc);
    }
    expect(await rateioPorCentroDeCusto(db, 2027, "2027-02-01")).toEqual([
      { centroDeCusto: "Duo", total: 2, valorCentavos: 10000 },
      { centroDeCusto: "Jurídico", total: 1, valorCentavos: 5000 },
      { centroDeCusto: "Loja REC", total: 1, valorCentavos: 5000 },
    ]);
  });
});
