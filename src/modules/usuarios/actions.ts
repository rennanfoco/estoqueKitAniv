"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { hashSenha } from "@/modules/auth/senha";
import { exigirAdmin } from "@/modules/auth/sessao";

export async function criarUsuario(fd: FormData) {
  await exigirAdmin();
  const senha = String(fd.get("senha") ?? "");
  if (senha.length < 8) return;
  getDb().insert(schema.usuarios).values({
    email: String(fd.get("email")).trim().toLowerCase(), nome: String(fd.get("nome")),
    senhaHash: hashSenha(senha), papel: fd.get("papel") === "admin" ? "admin" : "operador",
  }).onConflictDoNothing().run();
  revalidatePath("/usuarios");
}

export async function alternarUsuario(fd: FormData) {
  const eu = await exigirAdmin();
  const id = Number(fd.get("id"));
  if (id === eu.id) return; // não desativa a si mesmo
  const [u] = getDb().select().from(schema.usuarios).where(eq(schema.usuarios.id, id)).all();
  if (u) getDb().update(schema.usuarios).set({ ativo: !u.ativo }).where(eq(schema.usuarios.id, id)).run();
  revalidatePath("/usuarios");
}
