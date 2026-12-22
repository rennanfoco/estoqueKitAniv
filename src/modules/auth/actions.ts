"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { config } from "@/config/env";
import { getDb, schema } from "@/db";
import { COOKIE, DURACAO_S } from "./constantes";
import { limparFalhas, registrarFalha, segundosBloqueado, type ChaveLogin } from "./limite-tentativas";
import { verificarSenha } from "./senha";
import { criarToken } from "./token";

export interface EstadoLogin {
  erro: string | null;
  /** Devolvido para o campo não ser limpo após uma tentativa falha. */
  email: string;
}

/** IP do cliente (cabeçalho preenchido pelo proxy da hospedagem; na falta, um valor único). */
async function ipDoCliente(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconhecido";
}

export async function entrar(_: EstadoLogin, fd: FormData): Promise<EstadoLogin> {
  const db = getDb();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const chaveEmail: ChaveLogin = { tipo: "email", valor: email };
  const chaves: ChaveLogin[] = [chaveEmail, { tipo: "ip", valor: await ipDoCliente() }];

  // bloqueado: nem verifica a senha (não dá para continuar adivinhando)
  const espera = await segundosBloqueado(db, chaves);
  if (espera > 0) return { erro: `Muitas tentativas. Tente novamente em ${Math.ceil(espera / 60)} min.`, email };

  const [u] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.email, email));
  const ok = verificarSenha(String(fd.get("senha") ?? ""), u?.senhaHash);
  if (!ok || !u?.ativo) {
    await registrarFalha(db, chaves);
    return { erro: "E-mail ou senha inválidos", email };
  }
  await limparFalhas(db, chaveEmail);
  (await cookies()).set(COOKIE, criarToken(u.id), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: DURACAO_S, secure: config.cookieSeguro,
  });
  redirect("/");
}

export async function sair() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
