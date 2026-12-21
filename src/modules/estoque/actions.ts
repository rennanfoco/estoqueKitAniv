"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { exigirAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { entregarKit, reservarKit } from "./atribuicoes";
import { registrarRemessa } from "./remessas";

// operador: reservar e entregar. admin: registrar remessa.

export async function reservar(fd: FormData) {
  const u = await exigirUsuario();
  reservarKit(getDb(), Number(fd.get("colaboradorId")), Number(fd.get("ano")), {
    permitirOutraUnidade: fd.get("outraUnidade") === "on",
    usuario: u.email,
  });
  revalidatePath("/", "layout");
}

export async function entregar(fd: FormData) {
  const u = await exigirUsuario();
  entregarKit(getDb(), Number(fd.get("atribuicaoId")), u.email);
  revalidatePath("/", "layout");
}

export async function novaRemessa(fd: FormData) {
  const u = await exigirAdmin();
  const itens = [...fd.entries()]
    .filter(([k, v]) => k.startsWith("u_") && Number(v) > 0)
    .map(([k, v]) => ({ unidadeId: Number(k.slice(2)), quantidade: Number(v) }));
  if (!itens.length) return;
  registrarRemessa(getDb(), {
    semestre: String(fd.get("semestre")),
    dataRecebimento: String(fd.get("data")),
    valorUnitarioCentavos: Math.round(Number(String(fd.get("valor") ?? "0").replace(",", ".")) * 100),
    itens,
    usuario: u.email,
  });
  revalidatePath("/", "layout");
}
