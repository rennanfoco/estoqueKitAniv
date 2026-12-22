import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { COOKIE } from "./constantes";
import { lerToken } from "./token";

export type Usuario = typeof schema.usuarios.$inferSelect;

/** Usuário da sessão atual (ou null). Valida assinatura e consulta o banco a cada chamada. */
export async function usuarioAtual(): Promise<Usuario | null> {
  const id = lerToken((await cookies()).get(COOKIE)?.value);
  if (!id) return null;
  const [u] = await getDb().select().from(schema.usuarios).where(eq(schema.usuarios.id, id));
  return u?.ativo ? u : null;
}

/** Guarda para páginas, ações e rotas: exige usuário logado. */
export async function exigirUsuario(): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  return u;
}

/** Guarda para operações restritas a administradores; operador é levado ao início (sem erro 500). */
export async function exigirAdmin(): Promise<Usuario> {
  const u = await exigirUsuario();
  if (u.papel !== "admin") redirect("/");
  return u;
}

export const ehAdmin = (u: Usuario): boolean => u.papel === "admin";
