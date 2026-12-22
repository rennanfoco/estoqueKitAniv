import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { usuarios } from "@/db/schema";
import { limparFalhas } from "@/modules/auth/limite-tentativas";
import { hashSenha, verificarSenha } from "@/modules/auth/senha";

export const SENHA_MINIMA = 8;

/** O próprio usuário troca a senha, confirmando a atual. */
export async function trocarSenha(db: Db, usuarioId: number, atual: string, nova: string): Promise<"ok" | "atual" | "curta"> {
  if (nova.length < SENHA_MINIMA) return "curta";
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));
  if (!verificarSenha(atual, u?.senhaHash)) return "atual";
  await db.update(usuarios).set({ senhaHash: hashSenha(nova) }).where(eq(usuarios.id, usuarioId));
  return "ok";
}

/** Admin define uma nova senha (esquecimento) e libera o bloqueio por tentativas daquele e-mail. */
export async function redefinirSenha(db: Db, usuarioId: number, nova: string): Promise<boolean> {
  if (nova.length < SENHA_MINIMA) return false;
  const [u] = await db.update(usuarios).set({ senhaHash: hashSenha(nova) }).where(eq(usuarios.id, usuarioId)).returning({ email: usuarios.email });
  if (!u) return false;
  await limparFalhas(db, { tipo: "email", valor: u.email });
  return true;
}
