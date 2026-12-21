import { describe, expect, it } from "vitest";
import { parseColaboradoresCsv } from "./importacao-csv";

describe("csv", () => {
  it("ignora cabeçalho e converte datas BR", () => {
    const r = parseColaboradoresCsv("id;nome;nasc;unidade\n1;Ana;10/05/1990;SAO10;Vendas\n2,Bob,1985-12-01,REC");
    expect(r).toEqual([
      { idRh: "1", nome: "Ana", nascimento: "1990-05-10", unidade: "SAO10", area: "Vendas" },
      { idRh: "2", nome: "Bob", nascimento: "1985-12-01", unidade: "REC", area: "" },
    ]);
  });
});
