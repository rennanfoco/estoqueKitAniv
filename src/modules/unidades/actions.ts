"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { editarUnidade, ehTipoUnidade } from "./service";

export async function salvarUnidade(fd: FormData) {
  await exigirAdmin();
  const tipo = String(fd.get("tipo"));
  if (!ehTipoUnidade(tipo)) return;
  await editarUnidade(getDb(), Number(fd.get("id")), String(fd.get("nome") ?? ""), tipo);
  revalidatePath("/", "layout");
}
