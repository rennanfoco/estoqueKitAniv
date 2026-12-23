import { beforeEach, describe, expect, it } from "vitest";
import { schema, type Db } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import {
  ajustarEstoque, aniversarioEm, baixarKits, doarKits, carregarBase, estoqueHoje, indiceDe, previsaoPorUnidade, registrarRemessa,
} from "./index";

let db: Db;
let sao: number, rec: number;
let seq = 0;

const S1 = indiceDe({ ano: 2027, semestre: 1 });
const S2 = indiceDe({ ano: 2027, semestre: 2 });
const ANTES = "2026-12-22";

async function colab(unidadeId: number, nascimento = "1990-05-10", extra: Partial<typeof schema.colaboradores.$inferInsert> = {}) {
  const idRh = String(++seq);
  await db.insert(schema.colaboradores).values({ idRh, nome: idRh, dataNascimento: nascimento, unidadeId, ...extra });
}

const linha = async (indice: number, unidade: number, hoje = ANTES) =>
  previsaoPorUnidade(await carregarBase(db, hoje), indice).find((l) => l.unidadeId === unidade)!;
const hojeEm = async (unidade: number, hoje = ANTES) => estoqueHoje(await carregarBase(db, hoje)).get(unidade)!.quantidade;

beforeEach(async () => {
  db = await criarDbDeTeste();
  sao = (await primeiro(db.insert(schema.unidades).values({ codigo: "SAO10", nome: "Loja SAO10" }).returning())).id;
  rec = (await primeiro(db.insert(schema.unidades).values({ codigo: "REC", nome: "Loja REC" }).returning())).id;
  await registrarRemessa(db, { semestre: "2027-S1", dataRecebimento: ANTES, valorUnitarioCentavos: 4890,
    itens: [{ unidadeId: sao, quantidade: 3 }, { unidadeId: rec, quantidade: 1 }] });
});

describe("sobra e falta por semestre", () => {
  it("o kit sai do estoque no dia do aniversário", async () => {
    await colab(sao, "1990-03-10");
    await colab(sao, "1990-05-10");
    expect(await hojeEm(sao, "2027-03-09")).toBe(3);
    expect(await hojeEm(sao, "2027-03-10")).toBe(2);
    expect(await linha(S1, sao, "2027-03-10")).toMatchObject({ temos: 3, aniversariantes: 2, entregues: 1, saldo: 1 });
  });

  it("desligado antes do aniversário vira sobra; depois dele, já recebeu", async () => {
    await colab(sao, "1990-05-10", { status: "desligado", dataDesligamento: "2027-02-01" });
    await colab(sao, "1990-03-10", { status: "desligado", dataDesligamento: "2027-04-01" });
    expect(await linha(S1, sao)).toMatchObject({ aniversariantes: 1, saldo: 2 });
  });

  it("desligado do segundo semestre não muda a sobra do primeiro", async () => {
    await colab(sao, "1990-09-10", { status: "desligado", dataDesligamento: "2027-02-01" });
    expect(await linha(S1, sao)).toMatchObject({ aniversariantes: 0, saldo: 3 });
  });

  it("admitido depois do pedido consome kit, se entrou antes do aniversário", async () => {
    await colab(sao, "1990-05-10", { dataAdmissao: "2027-02-01" });
    await colab(sao, "1990-03-10", { dataAdmissao: "2027-04-01" });
    expect(await linha(S1, sao)).toMatchObject({ aniversariantes: 1 });
  });

  it("a sobra abate a compra do semestre seguinte; a falta não passa adiante", async () => {
    await colab(sao, "1990-05-10");
    for (let i = 0; i < 3; i++) await colab(sao, "1990-08-10");
    await colab(rec, "1990-05-10");
    await colab(rec, "1990-05-11");
    await colab(rec, "1990-08-10");
    expect(await linha(S2, sao)).toMatchObject({ temos: 2, saldo: -1 });
    expect(await linha(S1, rec)).toMatchObject({ temos: 1, saldo: -1 }); // a sobra de SAO não cobre REC
    expect(await linha(S2, rec)).toMatchObject({ temos: 0, saldo: -1 });
  });

  it("29/02 conta em 28/02 nos anos comuns", () => {
    expect(aniversarioEm("1992-02-29", 2027)).toBe("2027-02-28");
    expect(aniversarioEm("1992-02-29", 2028)).toBe("2028-02-29");
  });
});

describe("ajuste e baixa", () => {
  it("o número salvo é o que passa a aparecer, para mais e para menos", async () => {
    await colab(sao, "1990-03-10");
    const hoje = "2027-03-20";
    expect(await ajustarEstoque(db, sao, 2, 5, "rh", hoje)).toBe("ok");
    expect(await hojeEm(sao, hoje)).toBe(5);
    expect(await ajustarEstoque(db, sao, 5, 1, "rh", hoje)).toBe("ok");
    expect(await hojeEm(sao, hoje)).toBe(1);
    expect(await hojeEm(rec, hoje)).toBe(1);
  });

  it("compensa quem passou sem kit ao acrescentar", async () => {
    await colab(rec, "1990-03-10");
    await colab(rec, "1990-03-11");
    const hoje = "2027-03-20";
    expect(await ajustarEstoque(db, rec, 0, 2, "rh", hoje)).toBe("ok");
    expect(await hojeEm(rec, hoje)).toBe(2);
  });

  it("diminuir no semestre seguinte funciona mesmo com sobra carregada", async () => {
    for (let i = 0; i < 2; i++) await colab(sao, "1990-03-10");
    await registrarRemessa(db, { semestre: "2027-S2", dataRecebimento: "2027-06-20", itens: [{ unidadeId: sao, quantidade: 2 }] });
    const hoje = "2027-07-01";
    expect(await hojeEm(sao, hoje)).toBe(3);
    expect(await ajustarEstoque(db, sao, 3, 0, "rh", hoje)).toBe("ok");
    expect(await hojeEm(sao, hoje)).toBe(0);
  });

  it("recusa ajuste inválido ou feito sobre um número desatualizado", async () => {
    expect(await ajustarEstoque(db, sao, 3, -1, "rh", ANTES)).toBe("invalido");
    expect(await ajustarEstoque(db, sao, 3, 1.5, "rh", ANTES)).toBe("invalido");
    expect(await ajustarEstoque(db, sao, 9, 5, "rh", ANTES)).toBe("desatualizado");
    expect(await hojeEm(sao)).toBe(3);
  });

  it("baixa é tudo ou nada, exige motivo e respeita o que já saiu", async () => {
    await colab(sao, "1990-03-10");
    const hoje = "2027-03-20";
    expect(await baixarKits(db, sao, 3, "dano", "rh", hoje)).toBe(false);
    expect(await baixarKits(db, sao, 1, "  ", "rh", hoje)).toBe(false);
    expect(await baixarKits(db, sao, 2, "dano", "rh", hoje)).toBe(true);
    expect(await hojeEm(sao, hoje)).toBe(0);
  });
});

describe("doação entre unidades", () => {
  it("passa os kits de uma unidade para a outra, sem mudar o total", async () => {
    expect(await doarKits(db, sao, rec, 2, "rh", ANTES)).toBe("ok");
    expect(await hojeEm(sao)).toBe(1);
    expect(await hojeEm(rec)).toBe(3);
  });

  it("recusa mais do que a origem tem, mesma unidade e quantidade inválida", async () => {
    expect(await doarKits(db, sao, rec, 4, "rh", ANTES)).toBe("insuficiente");
    expect(await doarKits(db, sao, sao, 1, "rh", ANTES)).toBe("invalido");
    expect(await doarKits(db, sao, rec, 0, "rh", ANTES)).toBe("invalido");
    expect(await hojeEm(sao)).toBe(3);
  });

  it("sobra antiga doada não some na falta antiga de quem recebe", async () => {
    await colab(rec);
    await colab(rec); // 2 aniversários em maio para 1 kit: faltou 1 no 1º semestre
    const hoje = "2027-07-01";
    expect(await doarKits(db, sao, rec, 2, "rh", hoje)).toBe("ok");
    expect(await hojeEm(rec, hoje)).toBe(2);
    expect((await linha(S2, rec, hoje)).saldo).toBe(2);
    expect((await linha(S1, rec, hoje)).saldo).toBe(-1);
  });
});
