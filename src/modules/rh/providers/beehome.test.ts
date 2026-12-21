import { afterEach, describe, expect, it, vi } from "vitest";
import { lerConfigRh } from "../config";
import { beehomeProvider } from "./beehome";

const cfg = () => lerConfigRh({ RH_PROVIDER: "beehome", BEEHOME_URL: "https://x.mybeehome.com/", BEEHOME_USER: "u", BEEHOME_PASSWORD: "p" });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

afterEach(() => vi.unstubAllGlobals());

describe("beehomeProvider", () => {
  it("faz login, usa o token e mapeia a lista", async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json({ data: { token: "tok123" } }, 202))
      .mockResolvedValueOnce(json([
        { externalCode: "10", fullName: "Ana", birthdayString: "18/nov.", status: "ATIVO", companyDepartment: "Matriz", department: "Gente e Gestão" },
        { externalCode: "11", fullName: "Bia", birthdayString: "02/fev.", status: "INATIVO", companyDepartment: "Loja SAO10" },
      ]));
    vi.stubGlobal("fetch", f);
    const r = await beehomeProvider(cfg()).listarColaboradores();
    expect(f.mock.calls[0][0]).toBe("https://x.mybeehome.com/userdata/login");
    expect(f.mock.calls[1][0]).toBe("https://x.mybeehome.com/directory/list");
    expect(f.mock.calls[1][1].headers.Authorization).toBe("Bearer tok123");
    expect(r.map((c) => [c.idRh, c.desligado, c.unidade, c.area])).toEqual([
      ["10", false, "Matriz", "Gente e Gestão"], ["11", true, "Loja SAO10", null],
    ]);
  });

  it("esquema de autorização vazio envia o token puro", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ data: { token: "t" } })).mockResolvedValueOnce(json([]));
    vi.stubGlobal("fetch", f);
    await beehomeProvider(lerConfigRh({ ...process.env, RH_PROVIDER: "beehome", BEEHOME_URL: "https://x", BEEHOME_USER: "u", BEEHOME_PASSWORD: "p", BEEHOME_AUTH_SCHEME: "" })).listarColaboradores();
    expect(f.mock.calls[1][1].headers.Authorization).toBe("t");
  });

  it("login recusado vira erro claro", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({}, 401)));
    await expect(beehomeProvider(cfg()).listarColaboradores()).rejects.toThrow("Login no Beehome falhou (401)");
  });

  it("exige URL, usuário e senha", () => {
    expect(() => beehomeProvider(lerConfigRh({ RH_PROVIDER: "beehome" }))).toThrow(/BEEHOME_URL/);
  });
});
