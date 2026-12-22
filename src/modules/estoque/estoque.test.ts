import { describe, expect, it, beforeEach } from "vitest";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { schema, type Db } from "@/db";
import {
  ajustarEstoque, baixarKits, cancelarReserva, deficitPorUnidade, desfazerEntrega, entregarKit, liberarPorDesligamento,
  registrarRemessa, reservarEmLote, reservarKit, saldoPorUnidade,
} from "./index";

let db: Db;
let sao: number, rec: number;

async function colab(idRh: string, unidadeId: number) {
  const c = await primeiro(
    db.insert(schema.colaboradores).values({ idRh, nome: idRh, dataNascimento: "1990-05-10", unidadeId }).returning({ id: schema.colaboradores.id }),
  );
  return c.id;
}

const saldoDe = async (unidadeId: number) => (await saldoPorUnidade(db)).find((s) => s.unidadeId === unidadeId)!;

beforeEach(async () => {
  db = await criarDbDeTeste();
  sao = (await primeiro(db.insert(schema.unidades).values({ codigo: "SAO10", nome: "Loja SAO10" }).returning())).id;
  rec = (await primeiro(db.insert(schema.unidades).values({ codigo: "REC20", nome: "Loja REC20" }).returning())).id;
  await registrarRemessa(db, { semestre: "2026-S2", dataRecebimento: "2026-07-01", valorUnitarioCentavos: 4890,
    itens: [{ unidadeId: sao, quantidade: 2 }, { unidadeId: rec, quantidade: 1 }] });
});

const total = (s: { emEstoque: number; reservado: number; entregue: number; baixado: number }) => s.emEstoque + s.reservado + s.entregue + s.baixado;

describe("estoque de kits", () => {
  it("ajusta a quantidade livre para mais e para menos, sem mexer nos reservados", async () => {
    await reservarKit(db, await colab("A", sao), 2026);
    expect(await ajustarEstoque(db, sao, 1, 4, "rh")).toBe("ok");
    expect(await saldoDe(sao)).toMatchObject({ emEstoque: 4, reservado: 1, baixado: 0 });
    expect(await ajustarEstoque(db, sao, 4, 0, "rh")).toBe("ok");
    expect(await saldoDe(sao)).toMatchObject({ emEstoque: 0, reservado: 1, baixado: 4 });
  });

  it("recusa ajuste inválido ou feito sobre um número desatualizado", async () => {
    expect(await ajustarEstoque(db, sao, 2, -1, "rh")).toBe("invalido");
    expect(await ajustarEstoque(db, sao, 2, 1.5, "rh")).toBe("invalido");
    expect(await ajustarEstoque(db, sao, 3, 5, "rh")).toBe("desatualizado");
    expect((await saldoDe(sao)).emEstoque).toBe(2);
  });

  it("cancelar reserva devolve o kit, sem contar como desligamento, e permite reservar de novo", async () => {
    const a = await colab("A", sao);
    const atr = (await reservarKit(db, a, 2026))!;
    await cancelarReserva(db, atr, "rh");
    expect((await saldoDe(sao)).emEstoque).toBe(2);
    expect((await db.select().from(schema.movimentacoes)).some((m) => m.tipo === "liberacao")).toBe(false);
    await expect(cancelarReserva(db, atr, "rh")).rejects.toThrow();
    expect(await reservarKit(db, a, 2026)).not.toBeNull();
  });

  it("desfazer entrega volta a reservado; se desligado, o kit volta ao estoque", async () => {
    const a = await colab("A", sao);
    const atr = (await reservarKit(db, a, 2026))!;
    await entregarKit(db, atr, "rh");
    await desfazerEntrega(db, atr, "rh");
    expect((await saldoDe(sao)).reservado).toBe(1);
    await expect(desfazerEntrega(db, atr, "rh")).rejects.toThrow();
    await entregarKit(db, atr, "rh");
    await db.update(schema.colaboradores).set({ status: "desligado" });
    await desfazerEntrega(db, atr, "rh");
    expect((await saldoDe(sao)).emEstoque).toBe(2);
  });

  it("baixa é tudo ou nada e só atinge kits livres da unidade", async () => {
    await reservarKit(db, await colab("A", sao), 2026);
    expect(await baixarKits(db, sao, 2, "dano", "rh")).toBe(false);
    expect(await baixarKits(db, sao, 1, "  ", "rh")).toBe(false);
    expect(await baixarKits(db, sao, 1, "dano", "rh")).toBe(true);
    expect(await saldoDe(sao)).toMatchObject({ reservado: 1, baixado: 1, emEstoque: 0 });
    expect((await saldoDe(rec)).emEstoque).toBe(1);
  });

  it("reserva em lote: só o mês, só a própria unidade, sem duplicar", async () => {
    await colab("A", sao); await colab("B", sao); await colab("C", sao); // 2 kits em SAO
    await colab("D", rec);
    expect(await reservarEmLote(db, 6, 2026, "rh")).toEqual({ reservados: 0, semKit: 0 }); // nascidos em maio
    expect(await reservarEmLote(db, 5, 2026, "rh", rec)).toEqual({ reservados: 1, semKit: 0 });
    expect(await reservarEmLote(db, 5, 2026, "rh")).toEqual({ reservados: 2, semKit: 1 });
    expect(await reservarEmLote(db, 5, 2026, "rh")).toEqual({ reservados: 0, semKit: 1 });
    expect(await saldoDe(sao)).toMatchObject({ reservado: 2, emEstoque: 0 });
    const atrs = await db.select().from(schema.atribuicoes);
    expect(new Set(atrs.map((a) => a.kitId)).size).toBe(3);
  });

  it("desligado tem kit reservado liberado e volta ao estoque", async () => {
    const a = await colab("A", sao);
    await reservarKit(db, a, 2026);
    expect((await saldoDe(sao)).reservado).toBe(1);
    await liberarPorDesligamento(db, a);
    const s = await saldoDe(sao);
    expect(s.emEstoque).toBe(2);
    expect(s.reservado).toBe(0);
  });

  it("kit entregue nunca é liberado", async () => {
    const a = await colab("A", sao);
    const atr = (await reservarKit(db, a, 2026))!;
    await entregarKit(db, atr, "rh");
    expect(await liberarPorDesligamento(db, a)).toEqual([]);
    expect((await saldoDe(sao)).entregue).toBe(1);
  });

  it("realoca kit liberado (FIFO) para outro aniversariante da mesma unidade", async () => {
    const a = await colab("A", sao), b = await colab("B", sao), c = await colab("C", sao);
    await reservarKit(db, a, 2026); await reservarKit(db, b, 2026);
    expect(await reservarKit(db, c, 2026)).toBeNull(); // acabou
    await liberarPorDesligamento(db, a);
    expect(await reservarKit(db, c, 2026)).not.toBeNull();
  });

  it("só usa kit de outra unidade se permitido", async () => {
    const a = await colab("A", rec), b = await colab("B", rec);
    await reservarKit(db, a, 2026);
    expect(await reservarKit(db, b, 2026)).toBeNull();
    expect(await reservarKit(db, b, 2026, { permitirOutraUnidade: true })).not.toBeNull();
  });

  it("não reserva duas vezes no mesmo ano nem para desligado", async () => {
    const a = await colab("A", sao);
    await reservarKit(db, a, 2026);
    await expect(reservarKit(db, a, 2026)).rejects.toThrow();
    await db.update(schema.colaboradores).set({ status: "desligado" });
    await expect(reservarKit(db, a, 2027)).rejects.toThrow();
  });

  it("déficit conta só aniversariantes do semestre", async () => {
    await colab("A", rec);
    await db.update(schema.colaboradores).set({ dataNascimento: "0000-12-05" }); // dezembro = S2
    expect(await deficitPorUnidade(db, 2026, 1)).toEqual([]);
    expect((await deficitPorUnidade(db, 2026, 2)).find((x) => x.unidadeId === rec)).toMatchObject({ semKit: 1 });
  });

  it("déficit por unidade e invariante do total", async () => {
    await colab("A", rec); await colab("B", rec);
    const d = (await deficitPorUnidade(db, 2026, 1)).find((x) => x.unidadeId === rec)!;
    expect(d).toMatchObject({ semKit: 2, livres: 1, saldo: -1 });
    expect(await baixarKits(db, sao, 1, "perda", "rh")).toBe(true);
    const s = await saldoPorUnidade(db);
    expect(s.reduce((n, x) => n + total(x), 0)).toBe(3);
  });
});
