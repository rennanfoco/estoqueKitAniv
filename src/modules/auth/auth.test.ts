import { describe, expect, it } from "vitest";
import { hashSenha, verificarSenha } from "./senha";
import { DURACAO_S } from "./constantes";
import { criarToken, lerToken } from "./token";

describe("senha", () => {
  it("verifica senha e rejeita inexistente", () => {
    const h = hashSenha("correta-123");
    expect(verificarSenha("correta-123", h)).toBe(true);
    expect(verificarSenha("errada", h)).toBe(false);
    expect(verificarSenha("qualquer", undefined)).toBe(false);
  });
});

describe("token de sessão", () => {
  it("válido, adulterado e expirado", () => {
    const t = criarToken(7, 1_000_000);
    expect(lerToken(t, 1_000_000)).toBe(7);
    expect(lerToken(t.replace(/^7/, "8"), 1_000_000)).toBeNull();
    expect(lerToken(t, 1_000_000 + (DURACAO_S + 1) * 1000)).toBeNull();
    expect(lerToken(undefined)).toBeNull();
  });
});
