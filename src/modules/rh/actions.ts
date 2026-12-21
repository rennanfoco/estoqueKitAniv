"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { criarProvider } from "./providers";
import { sincronizarRh } from "./sync";

export async function sincronizarAgora() {
  await exigirAdmin();
  try {
    await sincronizarRh(getDb(), criarProvider());
  } catch {
    /* o erro fica registrado em sync_logs e aparece na tela */
  }
  revalidatePath("/", "layout");
}
