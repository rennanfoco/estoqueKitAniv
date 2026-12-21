import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { novaRemessa } from "@/modules/estoque/actions";
import { listarRemessas, listarUnidades, ultimasMovimentacoes } from "@/modules/estoque";
import { brl, dataHora } from "@/shared/format";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Estoque() {
  await exigirUsuario();
  const db = getDb();
  const unidades = listarUnidades(db);

  return (
    <div className="space-y-8">
      <Titulo>Estoque</Titulo>

      <Secao titulo="Remessas">
        <Tabela cabecalho={["Semestre", "Recebimento", "Valor unit.", "Obs."]} vazio="Nenhuma remessa registrada.">
          {listarRemessas(db).map((r) => (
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

      <Secao titulo="Últimas movimentações">
        <Tabela cabecalho={["Quando", "Tipo", "Unidade", "Usuário", "Detalhe"]} vazio="Sem movimentações.">
          {ultimasMovimentacoes(db).map((m) => (
            <tr key={m.id} className="border-t">
              <Celula1>{dataHora(m.criadoEm)}</Celula1><td>{m.tipo}</td><td>{m.unidade}</td><td>{m.usuario}</td><td>{m.detalhe}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
