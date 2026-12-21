import { beforeEach, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { criarDb, type Db } from "@/db";
import { LIMITES, limparFalhas, registrarFalha, segundosBloqueado, type ChaveLogin } from "./limite-tentativas";

let db: Db;
const email: ChaveLogin = { tipo: "email", valor: "a@b.com" };
const ip: ChaveLogin = { tipo: "ip", valor: "1.2.3.4" };
const T0 = Date.parse("2026-12-21T10:00:00Z");

beforeEach(() => {
  db = criarDb(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
});

describe("limite de tentativas de login", () => {
  it("bloqueia ao atingir o máximo de falhas e libera depois do tempo", () => {
    for (let i = 0; i < LIMITES.email.maxFalhas - 1; i++) registrarFalha(db, [email], T0 + i * 1000);
    expect(segundosBloqueado(db, [email], T0 + 5000)).toBe(0);
    registrarFalha(db, [email], T0 + 6000);
    expect(segundosBloqueado(db, [email], T0 + 7000)).toBeGreaterThan(14 * 60);
    expect(segundosBloqueado(db, [email], T0 + 6000 + LIMITES.email.bloqueioMs + 1000)).toBe(0);
  });

  it("falhas fora da janela não se acumulam", () => {
    for (let i = 0; i < 4; i++) registrarFalha(db, [email], T0 + i * 1000);
    registrarFalha(db, [email], T0 + LIMITES.email.janelaMs + 60_000); // janela nova: conta 1
    expect(segundosBloqueado(db, [email], T0 + LIMITES.email.janelaMs + 61_000)).toBe(0);
  });

  it("sucesso zera o e-mail; o bloqueio vale para qualquer chave bloqueada", () => {
    for (let i = 0; i < 4; i++) registrarFalha(db, [email, ip], T0 + i);
    limparFalhas(db, email);
    registrarFalha(db, [email], T0 + 10); // recomeça do 1
    expect(segundosBloqueado(db, [email], T0 + 20)).toBe(0);
    for (let i = 0; i < LIMITES.ip.maxFalhas; i++) registrarFalha(db, [ip], T0 + 100 + i);
    expect(segundosBloqueado(db, [email, ip], T0 + 200)).toBeGreaterThan(0); // IP bloqueado barra qualquer e-mail
  });
});
