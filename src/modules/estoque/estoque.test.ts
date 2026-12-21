import { describe, expect, it, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { criarDb, schema, type Db } from "@/db";
import {
  baixarKit, deficitPorUnidade, entregarKit, liberarPorDesligamento,
  registrarRemessa, reservarKit, saldoPorUnidade,
} from "./index";

let db: Db;
let sao: number, rec: number;

function colab(idRh: string, unidadeId: number) {
  return db.insert(schema.colaboradores)
    .values({ idRh, nome: idRh, dataNascimento: "1990-05-10", unidadeId })
    .returning({ id: schema.colaboradores.id }).all()[0].id;
}

beforeEach(() => {
  db = criarDb(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  sao = db.insert(schema.unidades).values({ codigo: "SAO10", nome: "Loja SAO10" }).returning().all()[0].id;
  rec = db.insert(schema.unidades).values({ codigo: "REC20", nome: "Loja REC20" }).returning().all()[0].id;
  registrarRemessa(db, { semestre: "2026-S2", dataRecebimento: "2026-07-01", valorUnitarioCentavos: 4890,
    itens: [{ unidadeId: sao, quantidade: 2 }, { unidadeId: rec, quantidade: 1 }] });
});

const total = (s: ReturnType<typeof saldoPorUnidade>[number]) => s.emEstoque + s.reservado + s.entregue + s.baixado;

describe("estoque de kits", () => {
  it("desligado tem kit reservado liberado e volta ao estoque", () => {
    const a = colab("A", sao);
    reservarKit(db, a, 2026);
    expect(saldoPorUnidade(db).find((s) => s.unidadeId === sao)!.reservado).toBe(1);
    liberarPorDesligamento(db, a);
    const s = saldoPorUnidade(db).find((x) => x.unidadeId === sao)!;
    expect(s.emEstoque).toBe(2);
    expect(s.reservado).toBe(0);
  });

  it("kit entregue nunca é liberado", () => {
    const a = colab("A", sao);
    const atr = reservarKit(db, a, 2026)!;
    entregarKit(db, atr, "rh");
    expect(liberarPorDesligamento(db, a)).toEqual([]);
    expect(saldoPorUnidade(db).find((s) => s.unidadeId === sao)!.entregue).toBe(1);
  });

  it("realoca kit liberado (FIFO) para outro aniversariante da mesma unidade", () => {
    const a = colab("A", sao), b = colab("B", sao), c = colab("C", sao);
    reservarKit(db, a, 2026); reservarKit(db, b, 2026);
    expect(reservarKit(db, c, 2026)).toBeNull(); // acabou
    liberarPorDesligamento(db, a);
    expect(reservarKit(db, c, 2026)).not.toBeNull();
  });

  it("só usa kit de outra unidade se permitido", () => {
    const a = colab("A", rec), b = colab("B", rec);
    reservarKit(db, a, 2026);
    expect(reservarKit(db, b, 2026)).toBeNull();
    expect(reservarKit(db, b, 2026, { permitirOutraUnidade: true })).not.toBeNull();
  });

  it("não reserva duas vezes no mesmo ano nem para desligado", () => {
    const a = colab("A", sao);
    reservarKit(db, a, 2026);
    expect(() => reservarKit(db, a, 2026)).toThrow();
    db.update(schema.colaboradores).set({ status: "desligado" }).run();
    expect(() => reservarKit(db, a, 2027)).toThrow();
  });

  it("déficit conta só aniversariantes do semestre", () => {
    colab("A", rec);
    db.update(schema.colaboradores).set({ dataNascimento: "0000-12-05" }).run(); // dezembro = S2
    expect(deficitPorUnidade(db, 2026, 1)).toEqual([]);
    expect(deficitPorUnidade(db, 2026, 2).find((x) => x.unidadeId === rec)).toMatchObject({ semKit: 1 });
  });

  it("déficit por unidade e invariante do total", () => {
    colab("A", rec); colab("B", rec);
    const d = deficitPorUnidade(db, 2026, 1).find((x) => x.unidadeId === rec)!;
    expect(d).toMatchObject({ semKit: 2, livres: 1, saldo: -1 });
    baixarKit(db, 1, "perda", "rh");
    const s = saldoPorUnidade(db);
    expect(s.reduce((n, x) => n + total(x), 0)).toBe(3);
  });
});
