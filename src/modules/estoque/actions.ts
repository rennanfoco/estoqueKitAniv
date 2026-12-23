"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { ajustarEstoque } from "./ajuste";
import { doarKits } from "./doacao";
import { baixarKits } from "./kits";
import { lerPeriodo, rotulo } from "./previsao";
import { registrarRemessa } from "./remessas";

// Só admin altera o estoque: ajustar quantidade, doar entre unidades, baixar kit e registrar remessa.

export async function baixar(fd: FormData) {
  const u = await exigirAdmin();
  const ok = await baixarKits(getDb(), Number(fd.get("unidadeId")), Number(fd.get("quantidade")), String(fd.get("motivo") ?? ""), u.email);
  revalidatePath("/", "layout");
  redirect(`/estoque?baixa=${ok ? "ok" : "erro"}`);
}

export async function doar(fd: FormData) {
  const u = await exigirAdmin();
  const resultado = await doarKits(
    getDb(), Number(fd.get("origem")), Number(fd.get("destino")), Number(fd.get("quantidade")), u.email,
  );
  revalidatePath("/", "layout");
  redirect(`/estoque?doacao=${resultado}`);
}

export async function ajustar(fd: FormData) {
  const u = await exigirAdmin();
  const texto = String(fd.get("quantidade") ?? "").trim();
  const resultado = await ajustarEstoque(
    getDb(), Number(fd.get("unidadeId")), Number(fd.get("esperado")), texto === "" ? NaN : Number(texto), u.email,
  );
  revalidatePath("/", "layout");
  const periodo = lerPeriodo(String(fd.get("sem") ?? ""));
  redirect(`/estoque?ajuste=${resultado}${periodo ? `&sem=${rotulo(periodo)}` : ""}`);
}

export async function novaRemessa(fd: FormData) {
  const u = await exigirAdmin();
  const itens = [...fd.entries()]
    .filter(([k, v]) => k.startsWith("u_") && Number(v) > 0)
    .map(([k, v]) => ({ unidadeId: Number(k.slice(2)), quantidade: Number(v) }));
  const periodo = lerPeriodo(String(fd.get("semestre") ?? "").trim().toUpperCase());
  if (!itens.length || !periodo) return;
  await registrarRemessa(getDb(), {
    semestre: rotulo(periodo),
    dataRecebimento: String(fd.get("data")),
    valorUnitarioCentavos: Math.round(Number(String(fd.get("valor") ?? "0").replace(",", ".")) * 100),
    itens,
    usuario: u.email,
  });
  revalidatePath("/", "layout");
}
