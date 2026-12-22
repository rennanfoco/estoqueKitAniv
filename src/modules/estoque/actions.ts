"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { exigirAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { ajustarEstoque } from "./ajuste";
import { cancelarReserva, desfazerEntrega, entregarKit, reservarKit } from "./atribuicoes";
import { baixarKits } from "./kits";
import { reservarEmLote } from "./lote";
import { registrarRemessa } from "./remessas";

// operador: reservar, entregar e cancelar reserva. admin: desfazer entrega, baixar kit, ajustar quantidade e registrar remessa.

export async function cancelar(fd: FormData) {
  const u = await exigirUsuario();
  await cancelarReserva(getDb(), Number(fd.get("atribuicaoId")), u.email);
  revalidatePath("/", "layout");
}

export async function desfazer(fd: FormData) {
  const u = await exigirAdmin();
  await desfazerEntrega(getDb(), Number(fd.get("atribuicaoId")), u.email);
  revalidatePath("/", "layout");
}

export async function baixar(fd: FormData) {
  const u = await exigirAdmin();
  const ok = await baixarKits(getDb(), Number(fd.get("unidadeId")), Number(fd.get("quantidade")), String(fd.get("motivo") ?? ""), u.email);
  revalidatePath("/", "layout");
  redirect(`/estoque?baixa=${ok ? "ok" : "erro"}`);
}

export async function ajustar(fd: FormData) {
  const u = await exigirAdmin();
  const texto = String(fd.get("quantidade") ?? "").trim();
  const resultado = await ajustarEstoque(
    getDb(), Number(fd.get("unidadeId")), Number(fd.get("esperado")), texto === "" ? NaN : Number(texto), u.email,
  );
  revalidatePath("/", "layout");
  redirect(`/estoque?ajuste=${resultado}`);
}

export async function reservar(fd: FormData) {
  const u = await exigirUsuario();
  await reservarKit(getDb(), Number(fd.get("colaboradorId")), Number(fd.get("ano")), {
    permitirOutraUnidade: fd.get("outraUnidade") === "on",
    usuario: u.email,
  });
  revalidatePath("/", "layout");
}

export async function reservarTodos(fd: FormData) {
  const u = await exigirUsuario();
  const mes = Number(fd.get("mes"));
  const ano = Number(fd.get("ano"));
  const unidade = Number(fd.get("unidadeId")) || undefined;
  if (!(mes >= 1 && mes <= 12) || !ano) return;
  const r = await reservarEmLote(getDb(), mes, ano, u.email, unidade);
  revalidatePath("/", "layout");
  redirect(`/aniversariantes?ano=${ano}&mes=${mes}${unidade ? `&unidade=${unidade}` : ""}&reservados=${r.reservados}&semKit=${r.semKit}`);
}

export async function entregar(fd: FormData) {
  const u = await exigirUsuario();
  await entregarKit(getDb(), Number(fd.get("atribuicaoId")), u.email);
  revalidatePath("/", "layout");
}

export async function novaRemessa(fd: FormData) {
  const u = await exigirAdmin();
  const itens = [...fd.entries()]
    .filter(([k, v]) => k.startsWith("u_") && Number(v) > 0)
    .map(([k, v]) => ({ unidadeId: Number(k.slice(2)), quantidade: Number(v) }));
  if (!itens.length) return;
  await registrarRemessa(getDb(), {
    semestre: String(fd.get("semestre")),
    dataRecebimento: String(fd.get("data")),
    valorUnitarioCentavos: Math.round(Number(String(fd.get("valor") ?? "0").replace(",", ".")) * 100),
    itens,
    usuario: u.email,
  });
  revalidatePath("/", "layout");
}
