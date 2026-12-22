"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { hashSenha } from "@/modules/auth/senha";
import { exigirAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { redefinirSenha, trocarSenha } from "./service";

export async function criarUsuario(fd: FormData) {
  await exigirAdmin();
  const senha = String(fd.get("senha") ?? "");
  if (senha.length < 8) return;
  await getDb().insert(schema.usuarios).values({
    email: String(fd.get("email")).trim().toLowerCase(), nome: String(fd.get("nome")),
    senhaHash: hashSenha(senha), papel: fd.get("papel") === "admin" ? "admin" : "operador",
  }).onConflictDoNothing();
  revalidatePath("/usuarios");
}

export async function trocarMinhaSenha(fd: FormData) {
  const eu = await exigirUsuario();
  const nova = String(fd.get("nova") ?? "");
  if (nova !== String(fd.get("confirmacao") ?? "")) redirect("/conta?senha=diferente");
  const r = await trocarSenha(getDb(), eu.id, String(fd.get("atual") ?? ""), nova);
  redirect(`/conta?senha=${r}`);
}

export async function redefinirSenhaDe(fd: FormData) {
  await exigirAdmin();
  const ok = await redefinirSenha(getDb(), Number(fd.get("id")), String(fd.get("senha") ?? ""));
  redirect(`/usuarios?senha=${ok ? "ok" : "erro"}`);
}

export async function alternarUsuario(fd: FormData) {
  const eu = await exigirAdmin();
  const id = Number(fd.get("id"));
  if (id === eu.id) return; // não desativa a si mesmo
  const [u] = await getDb().select().from(schema.usuarios).where(eq(schema.usuarios.id, id));
  if (u) await getDb().update(schema.usuarios).set({ ativo: !u.ativo }).where(eq(schema.usuarios.id, id));
  revalidatePath("/usuarios");
}
