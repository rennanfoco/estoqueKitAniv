import { describe, expect, it } from "vitest";
import { aniversarioSemAno, extrairLista, mapearColaborador, mapearLista, normalizarData } from "./mapping";

describe("normalizarData", () => {
  it("aceita BR, ISO e timestamp em ms", () => {
    expect(normalizarData("31/12/2025")).toBe("2025-12-31");
    expect(normalizarData("2025-12-31T00:00:00Z")).toBe("2025-12-31");
    expect(normalizarData("1700000000000")).toBe("2023-11-14");
    expect(normalizarData("")).toBeNull();
  });
});

describe("aniversarioSemAno", () => {
  it("converte formatos pt-BR e rejeita inválidos", () => {
    expect(aniversarioSemAno("18/nov.")).toBe("0000-11-18");
    expect(aniversarioSemAno("02/fev")).toBe("0000-02-02");
    expect(aniversarioSemAno("5/11")).toBe("0000-11-05");
    expect(aniversarioSemAno("29 de março")).toBe("0000-03-29");
    expect(aniversarioSemAno("32/nov.")).toBeNull();
    expect(aniversarioSemAno("xx")).toBeNull();
  });
});

describe("mapearColaborador", () => {
  const base = { id: 1, n: "A", d: "1990-01-02" };
  const map = { idRh: "id", nome: "n", nascimento: "d", desligamento: "x", situacao: "s" };

  it("detecta desligamento por data ou situação", () => {
    expect(mapearColaborador({ ...base, x: "2020-01-01" }, map, { hoje: "2026-01-01" })?.desligado).toBe(true);
    expect(mapearColaborador({ ...base, x: "2030-01-01" }, map, { hoje: "2026-01-01" })?.desligado).toBe(false);
    expect(mapearColaborador({ ...base, s: "Demitido" }, map)?.desligado).toBe(true);
    expect(mapearColaborador({ id: 1 }, map)).toBeNull();
  });

  it("aceita só dia e mês de aniversário", () => {
    const c = mapearColaborador(
      { externalCode: "9", fullName: "Ana", birthdayString: "18/nov.", status: "ATIVO", companyDepartment: "Matriz" },
      { idRh: "externalCode", nome: "fullName", aniversario: "birthdayString", situacao: "status", unidade: "companyDepartment" },
    );
    expect(c).toMatchObject({ idRh: "9", nascimento: "0000-11-18", desligado: false, unidade: "Matriz" });
  });
});

describe("mapearLista / extrairLista", () => {
  it("erro lista só nomes dos campos, nunca valores", () => {
    const lista = [{ externalCode: "1", fullName: "SEGREDO", status: "ATIVO" }];
    const map = { idRh: "externalCode", nome: "fullName", aniversario: "birthdayString" };
    expect(() => mapearLista(lista, map)).toThrow(/Campos recebidos: externalCode, fullName, status/);
    expect(() => mapearLista(lista, map)).not.toThrow(/SEGREDO/);
  });
  it("extrai lista pela raiz ou por caminho", () => {
    expect(extrairLista([1])).toEqual([1]);
    expect(extrairLista({ data: { items: [2] } }, "data.items")).toEqual([2]);
    expect(() => extrairLista({ foo: 1 })).toThrow(/Campos de topo: foo/);
  });
});
