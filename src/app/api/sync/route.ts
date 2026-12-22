import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { config } from "@/config/env";
import { getDb } from "@/db";
import { criarProvider } from "@/modules/rh/providers";
import { sincronizarRh } from "@/modules/rh/sync";

function tokenValido(req: Request): boolean {
  const esperado = config.syncToken;
  if (!esperado) return false;
  const recebido = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(recebido), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Tempo máximo da função (segundos): o sync lê o RH e grava em lotes. */
export const maxDuration = 60;
export const dynamic = "force-dynamic";

async function executar(req: Request) {
  if (!tokenValido(req)) return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  try {
    return NextResponse.json(await sincronizarRh(getDb(), criarProvider()));
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

/** Cron da Vercel chama por GET (com Authorization: Bearer <CRON_SECRET>); agendadores externos podem usar POST. */
export const GET = executar;
export const POST = executar;
