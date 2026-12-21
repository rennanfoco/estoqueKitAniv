import Link from "next/link";
import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { desligar, importarColaboradores } from "@/modules/colaboradores/actions";
import { aniversariantesDoMes } from "@/modules/colaboradores/queries";
import { entregar, reservar } from "@/modules/estoque/actions";
import { periodoPlanejado } from "@/modules/estoque";
import { MESES_ABREV } from "@/shared/format";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const SITUACAO = { reservado: "Reservado", entregue: "Entregue" } as const;

export default async function Aniversariantes({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const params = await searchParams;
  const hoje = new Date();
  const ano = Number(params.ano) || periodoPlanejado(getDb()).ano;
  const mes = Math.min(12, Math.max(1, Number(params.mes) || (ano === hoje.getFullYear() ? hoje.getMonth() + 1 : 1)));
  const lista = aniversariantesDoMes(getDb(), mes, ano);

  return (
    <div className="space-y-6">
      <Titulo>Aniversariantes de {MESES_ABREV[mes - 1]}/{ano}</Titulo>
      <div className="flex gap-2 text-sm">
        {[ano - 1, ano, ano + 1].map((a) => (
          <Link key={a} href={`/aniversariantes?ano=${a}&mes=${mes}`}
            className={`rounded border px-3 py-1 ${a === ano ? "bg-gray-900 text-white" : "bg-white"}`}>{a}</Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {MESES_ABREV.map((m, i) => (
          <Link key={m} href={`/aniversariantes?ano=${ano}&mes=${i + 1}`}
            className={`rounded border px-3 py-1 text-sm ${i + 1 === mes ? "bg-gray-900 text-white" : "bg-white"}`}>{m}</Link>
        ))}
      </div>

      <Tabela cabecalho={["Dia", "Nome", "Unidade", "Situação", "Ação"]} vazio="Nenhum aniversariante neste mês.">
        {lista.map((c) => (
          <tr key={c.id} className="border-t">
            <Celula1>{c.dia}</Celula1>
            <td>{c.nome}</td>
            <td>{c.unidade ?? "—"}</td>
            <td>{c.status === "desligado" ? "Desligado" : c.atribuicao ? SITUACAO[c.atribuicao.status] : "Sem kit"}</td>
            <td className="flex gap-2 py-1">
              {c.status === "ativo" && !c.atribuicao && (
                <form action={reservar} className="flex items-center gap-1">
                  <input type="hidden" name="colaboradorId" value={c.id} />
                  <input type="hidden" name="ano" value={ano} />
                  <label className="text-xs"><input type="checkbox" name="outraUnidade" /> outra unid.</label>
                  <button className="rounded bg-blue-600 px-2 py-1 text-white">Reservar</button>
                </form>
              )}
              {c.atribuicao?.status === "reservado" && (
                <form action={entregar}>
                  <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                  <button className="rounded bg-green-600 px-2 py-1 text-white">Entregar</button>
                </form>
              )}
              {admin && c.status === "ativo" && (
                <form action={desligar}>
                  <input type="hidden" name="colaboradorId" value={c.id} />
                  <button className="rounded border px-2 py-1">Desligar</button>
                </form>
              )}
            </td>
          </tr>
        ))}
      </Tabela>

      {admin && (
      <details className="rounded-lg border bg-white p-4">
        <summary className="cursor-pointer font-medium">Importar colaboradores (CSV) — até a integração com o RH</summary>
        <form action={importarColaboradores} className="mt-3 space-y-2">
          <p className="text-xs text-gray-500">Formato: idRh;nome;nascimento (DD/MM/AAAA);código da unidade (ex.: SAO10, MATRIZ);área</p>
          <textarea name="csv" rows={6} className="w-full rounded border p-2 font-mono text-xs" />
          <button className="rounded bg-gray-900 px-3 py-1 text-white">Importar</button>
        </form>
      </details>
      )}
    </div>
  );
}
