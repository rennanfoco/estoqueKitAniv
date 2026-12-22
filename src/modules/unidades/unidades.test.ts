import { describe, expect, it } from "vitest";
import { schema } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { editarUnidade } from "./service";

describe("editar unidade", () => {
  it("muda nome e tipo, mantém o código e limpa centro de custo ao deixar de ser Matriz", async () => {
    const db = await criarDbDeTeste();
    const u = await primeiro(db.insert(schema.unidades).values({ codigo: "X", nome: "Antigo", tipo: "matriz" }).returning());
    await db.insert(schema.colaboradores).values({ idRh: "1", nome: "1", dataNascimento: "0000-01-01", unidadeId: u.id, centroCusto: "TI" });
    await editarUnidade(db, u.id, " Novo ", "loja");
    expect((await db.select().from(schema.unidades))[0]).toMatchObject({ codigo: "X", nome: "Novo", tipo: "loja" });
    expect((await db.select().from(schema.colaboradores))[0].centroCusto).toBeNull();
  });
});
