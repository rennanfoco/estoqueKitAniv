import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { baixar, novaRemessa } from "@/modules/estoque/actions";
import { listarRemessas, listarUnidades, ultimasMovimentacoes } from "@/modules/estoque";
import { brl, dataHora } from "@/shared/format";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Estoque({ searchParams }: { searchParams: Promise<{ baixa?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const { baixa } = await searchParams;
  const db = getDb();
  const [unidades, remessas, movimentacoes] = await Promise.all([listarUnidades(db), listarRemessas(db), ultimasMovimentacoes(db)]);

  return (
    <div className="space-y-8">
      <Titulo>Estoque</Titulo>
      {baixa === "ok" && <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm">Baixa registrada.</p>}
      {baixa === "erro" && (
        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm">Baixa não registrada: não há essa quantidade de kits livres na unidade.</p>
      )}

      <Secao titulo="Remessas">
        <Tabela cabecalho={["Semestre", "Recebimento", "Valor unit.", "Obs."]} vazio="Nenhuma remessa registrada.">
          {remessas.map((r) => (
            <tr key={r.id} className="border-t">
              <Celula1>{r.semestre}</Celula1><td>{r.dataRecebimento}</td><td>{brl(r.valorUnitarioCentavos)}</td><td>{r.observacao}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>

      <details className="rounded-lg border bg-white p-4">
        <summary className="cursor-pointer font-medium">Registrar nova remessa</summary>
        <form action={novaRemessa} className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-3 text-sm">
            <input name="semestre" placeholder="2027-S2" required className="rounded border p-1" />
            <input name="data" type="date" required className="rounded border p-1" />
            <input name="valor" placeholder="Valor unit. (48,90)" className="rounded border p-1" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
            {unidades.map((u) => (
              <label key={u.id} className="flex items-center justify-between gap-2">{u.nome}
                <input name={`u_${u.id}`} type="number" min={0} defaultValue={0} className="w-16 rounded border p-1" />
              </label>
            ))}
          </div>
          <button className="rounded bg-gray-900 px-3 py-1 text-white">Registrar</button>
        </form>
      </details>

      {admin && (
        <details className="rounded-lg border bg-white p-4">
          <summary className="cursor-pointer font-medium">Baixar kit (perda ou dano)</summary>
          <form action={baixar} className="mt-3 flex flex-wrap gap-3 text-sm">
            <select name="unidadeId" required className="rounded border p-1">
              {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
            <input name="quantidade" type="number" min={1} defaultValue={1} required className="w-20 rounded border p-1" />
            <input name="motivo" placeholder="Motivo (obrigatório)" required className="min-w-64 rounded border p-1" />
            <button className="rounded bg-gray-900 px-3 py-1 text-white">Dar baixa</button>
          </form>
        </details>
      )}

      <Secao titulo="Últimas movimentações">
        <Tabela cabecalho={["Quando", "Tipo", "Unidade", "Usuário", "Detalhe"]} vazio="Sem movimentações.">
          {movimentacoes.map((m) => (
            <tr key={m.id} className="border-t">
              <Celula1>{dataHora(m.criadoEm)}</Celula1><td>{m.tipo}</td><td>{m.unidade}</td><td>{m.usuario}</td><td>{m.detalhe}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
