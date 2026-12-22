import { describe, expect, it } from "vitest";
import { schema } from "@/db";
import { criarDbDeTeste } from "@/db/teste";
import { datasDaJanela, proximosAniversariantes } from "./proximos";

describe("próximos aniversariantes", () => {
  it("atravessa a virada do ano, ignora desligados e fora da janela", async () => {
    const db = await criarDbDeTeste();
    const novo = (idRh: string, nasc: string, status: "ativo" | "desligado" = "ativo") => ({ idRh, nome: idRh, dataNascimento: nasc, status });
    await db.insert(schema.colaboradores).values([
      novo("jan", "0000-01-03"), novo("dez", "0000-12-25"), novo("fora", "0000-02-10"), novo("saiu", "0000-12-26", "desligado"),
    ]);
    const r = await proximosAniversariantes(db, 15, "2026-12-22");
    expect(r.map((c) => [c.nome, c.data, c.situacao])).toEqual([["dez", "2026-12-25", "sem_kit"], ["jan", "2027-01-03", "sem_kit"]]);
  });

  it("29/02 aparece em 28/02 quando o ano não é bissexto", () => {
    expect(datasDaJanela("2027-02-20", 10).get("02-29")).toBe("2027-02-28");
    expect(datasDaJanela("2028-02-20", 10).get("02-29")).toBe("2028-02-29");
  });
});
