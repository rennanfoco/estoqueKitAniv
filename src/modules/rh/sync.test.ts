import { beforeEach, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import { criarDb, schema, type Db } from "@/db";
import { registrarRemessa, reservarKit, saldoPorUnidade } from "@/modules/estoque";
import { sincronizarRh } from "./sync";
import type { RhColaborador, RhProvider } from "./types";

let db: Db;
let sao: number;
const rh = (lista: RhColaborador[]): RhProvider => ({ nome: "fake", listarColaboradores: async () => lista });
const c = (idRh: string, extra: Partial<RhColaborador> = {}): RhColaborador =>
  ({ idRh, nome: `N${idRh}`, nascimento: "1990-05-10", desligado: false, unidade: "SAO10", ...extra });
const colab = (idRh: string) => db.select().from(schema.colaboradores).where(eq(schema.colaboradores.idRh, idRh)).all()[0];

beforeEach(() => {
  db = criarDb(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  sao = db.insert(schema.unidades).values({ codigo: "SAO10", nome: "SAO10" }).returning().all()[0].id;
  registrarRemessa(db, { semestre: "S", dataRecebimento: "2026-01-01", itens: [{ unidadeId: sao, quantidade: 2 }] });
});

describe("sincronizarRh", () => {
  it("cria, atualiza e libera kit reservado de quem foi desligado", async () => {
    let r = await sincronizarRh(db, rh([c("1"), c("2")]));
    expect(r).toMatchObject({ criados: 2, atualizados: 0, desligados: 0 });
    reservarKit(db, colab("1").id, 2026);
    expect(saldoPorUnidade(db)[0].reservado).toBe(1);

    r = await sincronizarRh(db, rh([c("1", { desligado: true, desligamento: "2026-03-01" }), c("2")]));
    expect(r).toMatchObject({ criados: 0, atualizados: 2, desligados: 1, kitsLiberados: 1 });
    expect(saldoPorUnidade(db)[0]).toMatchObject({ emEstoque: 2, reservado: 0 });

    r = await sincronizarRh(db, rh([c("1", { desligado: true }), c("2")])); // idempotente
    expect(r.desligados).toBe(0);
  });

  it("quem some da resposta não é desligado; unidade desconhecida é avisada", async () => {
    await sincronizarRh(db, rh([c("1"), c("2")]));
    const r = await sincronizarRh(db, rh([c("2", { unidade: "XYZ" })]));
    expect(r.desligados).toBe(0);
    expect(r.unidadesDesconhecidas).toEqual(["XYZ"]);
    expect(colab("1").status).toBe("ativo");
    expect(colab("2").unidadeId).toBe(sao); // mantém a unidade já conhecida
  });

  it("casa unidade por nome, sem acento nem caixa", async () => {
    db.update(schema.unidades).set({ nome: "Escritório SAO" }).run();
    await sincronizarRh(db, rh([c("1", { unidade: "escritorio sao" }), c("2", { unidade: "sao10" })]));
    expect(db.select().from(schema.colaboradores).all().every((x) => x.unidadeId === sao)).toBe(true);
  });

  it("traduz nome de unidade do RH por alias (ex.: cidade -> código)", async () => {
    const rec = db.insert(schema.unidades).values({ codigo: "REC", nome: "Loja REC" }).returning().all()[0].id;
    const r = await sincronizarRh(db, rh([c("1", { unidade: "Recife" }), c("2", { unidade: "Cidade X" })]), { Recife: "REC" });
    expect(colab("1").unidadeId).toBe(rec);
    expect(r.unidadesDesconhecidas).toEqual(["Cidade X"]);
  });

  it("registra erro do provider no sync_logs", async () => {
    const ruim: RhProvider = { nome: "x", listarColaboradores: async () => { throw new Error("API fora"); } };
    await expect(sincronizarRh(db, ruim)).rejects.toThrow("API fora");
    expect(db.select().from(schema.syncLogs).all()[0]).toMatchObject({ status: "erro", erro: "API fora" });
  });
});

describe("modelo Matriz / Loja", () => {
  const aliases = { "Duo Technology": { unidade: "MATRIZ", centroCusto: "Duo" }, Recife: "REC" };
  let matriz: number;
  beforeEach(() => {
    matriz = db.insert(schema.unidades).values({ codigo: "MATRIZ", nome: "Matriz", tipo: "matriz" }).returning().all()[0].id;
    db.insert(schema.unidades).values({ codigo: "REC", nome: "Loja REC", tipo: "loja" }).run();
  });

  it("Matriz usa o centro de custo do RH; Duo/Seminovos viram Matriz com o próprio centro de custo", async () => {
    await sincronizarRh(db, rh([
      c("1", { unidade: "Matriz", centroCusto: "Jurídico" }),
      c("2", { unidade: "Duo Technology", centroCusto: "Qualquer" }),
    ]), aliases);
    expect(colab("1")).toMatchObject({ unidadeId: matriz, centroCusto: "Jurídico" });
    expect(colab("2")).toMatchObject({ unidadeId: matriz, centroCusto: "Duo" });
  });

  it("loja não tem centro de custo, mesmo que o RH envie um departamento", async () => {
    await sincronizarRh(db, rh([c("3", { unidade: "Recife", centroCusto: "Vendas" })]), aliases);
    expect(colab("3").centroCusto).toBeNull();
  });
});
