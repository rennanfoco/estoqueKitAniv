import { beforeEach, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { criarDb, schema, type Db } from "@/db";
import { entregarKit, liberarPorDesligamento, registrarRemessa, reservarKit } from "@/modules/estoque";
import { economiaDesligamentos, entregas, rateioPorCentroDeCusto, resumoPorRemessa } from "./queries";

describe("relatórios", () => {
  let db: Db;
  beforeEach(() => {
    db = criarDb(":memory:");
    migrate(db, { migrationsFolder: "./drizzle" });
  });

  it("conta liberados/reaproveitados, entregas e semestres", () => {
    const u = db.insert(schema.unidades).values({ codigo: "A", nome: "A" }).returning().all()[0].id;
    const col = (id: string) =>
      db.insert(schema.colaboradores).values({ idRh: id, nome: id, dataNascimento: "1990-01-01", unidadeId: u, area: "Vendas" }).returning().all()[0].id;
    registrarRemessa(db, { semestre: "2026-S2", dataRecebimento: "2026-07-01", valorUnitarioCentavos: 4890, itens: [{ unidadeId: u, quantidade: 1 }] });
    const a = col("a"), b = col("b");

    reservarKit(db, a, 2026);
    liberarPorDesligamento(db, a);
    expect(economiaDesligamentos(db)).toEqual({ liberados: 1, reaproveitados: 0, valorReaproveitadoCentavos: 0 });

    const atr = reservarKit(db, b, 2026)!;
    entregarKit(db, atr, "rh");
    expect(economiaDesligamentos(db)).toEqual({ liberados: 1, reaproveitados: 1, valorReaproveitadoCentavos: 4890 });
    expect(entregas(db, 2026)).toHaveLength(1);
    expect(resumoPorRemessa(db)).toEqual([{ semestre: "2026-S2", recebidos: 1, emEstoque: 0, reservados: 0, entregues: 1, baixados: 0 }]);
  });
  it('rateio: Matriz por centro de custo, loja pelo nome da loja, com custo', () => {
    const matriz = db.insert(schema.unidades).values({ codigo: 'MATRIZ', nome: 'Matriz', tipo: 'matriz' }).returning().all()[0].id;
    const loja = db.insert(schema.unidades).values({ codigo: 'REC', nome: 'Loja REC', tipo: 'loja' }).returning().all()[0].id;
    registrarRemessa(db, { semestre: '2027-S1', dataRecebimento: '2026-12-01', valorUnitarioCentavos: 5000, itens: [{ unidadeId: matriz, quantidade: 3 }, { unidadeId: loja, quantidade: 1 }] });
    const col = (id: string, unidadeId: number, centroCusto: string | null) =>
      db.insert(schema.colaboradores).values({ idRh: id, nome: id, dataNascimento: '0000-01-10', unidadeId, centroCusto }).returning().all()[0].id;
    for (const [id, u, cc] of [['a', matriz, 'Duo'], ['b', matriz, 'Duo'], ['c', matriz, 'Jurídico'], ['d', loja, null]] as const) {
      entregarKit(db, reservarKit(db, col(id, u, cc), 2027)!, 'rh');
    }
    expect(rateioPorCentroDeCusto(db, 2027)).toEqual([
      { centroDeCusto: 'Duo', total: 2, valorCentavos: 10000 },
      { centroDeCusto: 'Jurídico', total: 1, valorCentavos: 5000 },
      { centroDeCusto: 'Loja REC', total: 1, valorCentavos: 5000 },
    ]);
  });
});
