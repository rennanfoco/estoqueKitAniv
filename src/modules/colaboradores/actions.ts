"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { desligarColaborador, importarColaboradoresCsv } from "./service";

export async function desligar(fd: FormData) {
  const u = await exigirAdmin();
  await desligarColaborador(getDb(), Number(fd.get("colaboradorId")), u.email);
  revalidatePath("/", "layout");
}

export async function importarColaboradores(fd: FormData) {
  await exigirAdmin();
  await importarColaboradoresCsv(getDb(), String(fd.get("csv") ?? ""));
  revalidatePath("/", "layout");
}
