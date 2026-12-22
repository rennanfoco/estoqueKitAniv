import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { ehTipoExportacao, gerarCsv } from "@/modules/relatorios/exportacao";

export async function GET(req: Request) {
  await exigirUsuario();
  const tipo = new URL(req.url).searchParams.get("tipo");
  if (!ehTipoExportacao(tipo)) return new Response("tipo inválido", { status: 400 });
  const { nome, csv } = await gerarCsv(getDb(), tipo);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nome}.csv"` },
  });
}
