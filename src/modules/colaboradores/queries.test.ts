import { describe, expect, it } from "vitest";
import { schema } from "@/db";
import { criarDbDeTeste } from "@/db/teste";
import { aniversariantesDoMes } from "./queries";

describe("aniversariantes do mês", () => {
  it("desligado some da lista quando vira o mês", async () => {
    const db = await criarDbDeTeste();
    const novo = (idRh: string, saiu?: string) => ({
      idRh, nome: idRh, dataNascimento: "0000-05-10",
      status: saiu ? ("desligado" as const) : ("ativo" as const), dataDesligamento: saiu ?? null,
    });
    await db.insert(schema.colaboradores).values([novo("ativo"), novo("este-mes", "2027-03-01"), novo("mes-passado", "2027-02-28")]);
    const r = await aniversariantesDoMes(db, 5, 2027, "2027-03-15");
    expect(r.map((c) => c.nome)).toEqual(["ativo", "este-mes"]);
  });
});
