import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { schema, type Db } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { registrarRemessa } from "@/modules/estoque";
import { sincronizarRh } from "./sync";
import type { RhColaborador, RhProvider } from "./types";

let db: Db;
let sao: number;
const rh = (lista: RhColaborador[]): RhProvider => ({ nome: "fake", listarColaboradores: async () => lista });
const c = (idRh: string, extra: Partial<RhColaborador> = {}): RhColaborador =>
  ({ idRh, nome: `N${idRh}`, nascimento: "1990-05-10", desligado: false, unidade: "SAO10", ...extra });
const colab = async (idRh: string) => primeiro(db.select().from(schema.colaboradores).where(eq(schema.colaboradores.idRh, idRh)));

beforeEach(async () => {
  db = await criarDbDeTeste();
  sao = (await primeiro(db.insert(schema.unidades).values({ codigo: "SAO10", nome: "SAO10" }).returning())).id;
  await registrarRemessa(db, { semestre: "S", dataRecebimento: "2026-01-01", itens: [{ unidadeId: sao, quantidade: 2 }] });
});

describe("sincronizarRh", () => {
  it("registra o total de ativos de cada sincronização", async () => {
    await sincronizarRh(db, rh([c("1"), c("2")]));
    await sincronizarRh(db, rh([c("1", { desligado: true }), c("2")]));
    expect((await db.select().from(schema.syncLogs)).map((l) => l.ativos)).toEqual([2, 1]);
  });

  it("não traz quem já chega desligado", async () => {
    const r = await sincronizarRh(db, rh([c("1"), c("8", { desligado: true, desligamento: "2026-03-01" })]));
    expect(r).toMatchObject({ criados: 1, desligados: 0 });
    expect(await db.select().from(schema.colaboradores)).toHaveLength(1);
  });

  it("mantém a data em que o desligamento foi percebido", async () => {
    await sincronizarRh(db, rh([c("9")]));
    await sincronizarRh(db, rh([c("9", { desligado: true, desligamento: "2026-03-01" })]));
    await sincronizarRh(db, rh([c("9", { desligado: true, desligamento: "2026-04-15" })]));
    expect((await colab("9")).dataDesligamento).toBe("2026-03-01");
  });

  it("cria, atualiza e marca quem foi desligado, com a data", async () => {
    let r = await sincronizarRh(db, rh([c("1"), c("2")]));
    expect(r).toMatchObject({ criados: 2, atualizados: 0, desligados: 0 });
    r = await sincronizarRh(db, rh([c("1", { desligado: true, desligamento: "2026-03-01" }), c("2")]));
    expect(r).toMatchObject({ criados: 0, atualizados: 2, desligados: 1 });
    expect(await colab("1")).toMatchObject({ status: "desligado", dataDesligamento: "2026-03-01" });

    r = await sincronizarRh(db, rh([c("1", { desligado: true }), c("2")])); // idempotente
    expect(r.desligados).toBe(0);
  });

  it("quem some da resposta não é desligado; unidade desconhecida é avisada", async () => {
    await sincronizarRh(db, rh([c("1"), c("2")]));
    const r = await sincronizarRh(db, rh([c("2", { unidade: "XYZ" })]));
    expect(r.desligados).toBe(0);
    expect(r.unidadesDesconhecidas).toEqual(["XYZ"]);
    expect((await colab("1")).status).toBe("ativo");
    expect((await colab("2")).unidadeId).toBe(sao); // mantém a unidade já conhecida
  });

  it("casa unidade por nome, sem acento nem caixa", async () => {
    await db.update(schema.unidades).set({ nome: "Escritório SAO" });
    await sincronizarRh(db, rh([c("1", { unidade: "escritorio sao" }), c("2", { unidade: "sao10" })]));
    expect((await db.select().from(schema.colaboradores)).every((x) => x.unidadeId === sao)).toBe(true);
  });

  it("traduz nome de unidade do RH por alias (ex.: cidade -> código)", async () => {
    const rec = (await primeiro(db.insert(schema.unidades).values({ codigo: "REC", nome: "Loja REC" }).returning())).id;
    const r = await sincronizarRh(db, rh([c("1", { unidade: "Recife" }), c("2", { unidade: "Cidade X" })]), { Recife: "REC" });
    expect((await colab("1")).unidadeId).toBe(rec);
    expect(r.unidadesDesconhecidas).toEqual(["Cidade X"]);
  });

  it("registra erro do provider no sync_logs", async () => {
    const ruim: RhProvider = { nome: "x", listarColaboradores: async () => { throw new Error("API fora"); } };
    await expect(sincronizarRh(db, ruim)).rejects.toThrow("API fora");
    expect((await db.select().from(schema.syncLogs))[0]).toMatchObject({ status: "erro", erro: "API fora" });
  });
});

describe("modelo Matriz / Loja", () => {
  const aliases = { "Duo Technology": { unidade: "MATRIZ", centroCusto: "Duo" }, Recife: "REC" };
  let matriz: number;
  beforeEach(async () => {
    matriz = (await primeiro(db.insert(schema.unidades).values({ codigo: "MATRIZ", nome: "Matriz", tipo: "matriz" }).returning())).id;
    await db.insert(schema.unidades).values({ codigo: "REC", nome: "Loja REC", tipo: "loja" });
  });

  it("Matriz usa o centro de custo do RH; Duo/Seminovos viram Matriz com o próprio centro de custo", async () => {
    await sincronizarRh(db, rh([
      c("1", { unidade: "Matriz", centroCusto: "Jurídico" }),
      c("2", { unidade: "Duo Technology", centroCusto: "Qualquer" }),
    ]), aliases);
    expect(await colab("1")).toMatchObject({ unidadeId: matriz, centroCusto: "Jurídico" });
    expect(await colab("2")).toMatchObject({ unidadeId: matriz, centroCusto: "Duo" });
  });

  it("loja não tem centro de custo, mesmo que o RH envie um departamento", async () => {
    await sincronizarRh(db, rh([c("3", { unidade: "Recife", centroCusto: "Vendas" })]), aliases);
    expect((await colab("3")).centroCusto).toBeNull();
  });
});

describe("sincronização em lotes", () => {
  it("grava só o que mudou e aguenta mais de um lote", async () => {
    const lista = Array.from({ length: 250 }, (_, i) => c(String(i)));
    expect(await sincronizarRh(db, rh(lista))).toMatchObject({ criados: 250, atualizados: 0 });
    const mexido = lista.map((x, i) => (i === 7 ? { ...x, nome: "Outro nome" } : x));
    await sincronizarRh(db, rh(mexido));
    expect((await colab("7")).nome).toBe("Outro nome");
    expect((await db.select().from(schema.colaboradores)).length).toBe(250);
  });

  it("matrícula repetida na resposta do RH não duplica o colaborador", async () => {
    await sincronizarRh(db, rh([c("1"), c("1", { nome: "Última" })]));
    const todos = await db.select().from(schema.colaboradores);
    expect(todos).toHaveLength(1);
    expect(todos[0].nome).toBe("Última");
  });
});
