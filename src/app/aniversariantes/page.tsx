import Link from "next/link";
import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { desligar, importarColaboradores } from "@/modules/colaboradores/actions";
import { aniversariantesDoMes } from "@/modules/colaboradores/queries";
import { cancelar, desfazer, entregar, reservar, reservarTodos } from "@/modules/estoque/actions";
import { listarUnidades, periodoPlanejado } from "@/modules/estoque";
import { MESES_ABREV, hojeSp } from "@/shared/format";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const SITUACAO = { reservado: "Reservado", entregue: "Entregue" } as const;

export default async function Aniversariantes({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string; unidade?: string; reservados?: string; semKit?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const params = await searchParams;
  const hoje = hojeSp();
  const ano = Number(params.ano) || (await periodoPlanejado(getDb())).ano;
  const mes = Math.min(12, Math.max(1, Number(params.mes) || (ano === hoje.ano ? hoje.mes : 1)));
  const unidade = Number(params.unidade) || undefined;
  const [todos, unidades] = await Promise.all([aniversariantesDoMes(getDb(), mes, ano), listarUnidades(getDb())]);
  const lista = unidade ? todos.filter((c) => c.unidadeId === unidade) : todos;
  const pendentes = lista.filter((c) => c.status === "ativo" && !c.atribuicao).length;
  const filtro = unidade ? `&unidade=${unidade}` : "";

  return (
    <div className="space-y-6">
      <Titulo>Aniversariantes de {MESES_ABREV[mes - 1]}/{ano}</Titulo>
      <div className="flex gap-2 text-sm">
        {[ano - 1, ano, ano + 1].map((a) => (
          <Link key={a} href={`/aniversariantes?ano=${a}&mes=${mes}${filtro}`}
            className={`rounded border px-3 py-1 ${a === ano ? "bg-gray-900 text-white" : "bg-white"}`}>{a}</Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {MESES_ABREV.map((m, i) => (
          <Link key={m} href={`/aniversariantes?ano=${ano}&mes=${i + 1}${filtro}`}
            className={`rounded border px-3 py-1 text-sm ${i + 1 === mes ? "bg-gray-900 text-white" : "bg-white"}`}>{m}</Link>
        ))}
      </div>

      {params.reservados != null && (
        <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm">
          {Number(params.reservados)} kit(s) reservado(s); {Number(params.semKit)} aniversariante(s) sem kit disponível na unidade.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <form method="get" className="flex items-center gap-2">
          <input type="hidden" name="ano" value={ano} />
          <input type="hidden" name="mes" value={mes} />
          <select key={unidade ?? "todas"} name="unidade" defaultValue={unidade ?? ""} className="rounded border p-1">
            <option value="">Todas as unidades</option>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
          <button className="rounded border bg-white px-2 py-1">Filtrar</button>
        </form>
        {pendentes > 0 && (
          <form action={reservarTodos}>
            <input type="hidden" name="ano" value={ano} />
            <input type="hidden" name="mes" value={mes} />
            <input type="hidden" name="unidadeId" value={unidade ?? ""} />
            <button className="rounded bg-blue-600 px-3 py-1 text-white">Reservar todos ({pendentes} sem kit)</button>
          </form>
        )}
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
              {c.atribuicao?.status === "reservado" && (
                <form action={cancelar}>
                  <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                  <button className="rounded border px-2 py-1">Cancelar reserva</button>
                </form>
              )}
              {admin && c.atribuicao?.status === "entregue" && (
                <form action={desfazer}>
                  <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                  <button className="rounded border px-2 py-1">Desfazer entrega</button>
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
