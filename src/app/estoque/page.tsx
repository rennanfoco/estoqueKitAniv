import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { listarRemessas, listarUnidades, ultimasMovimentacoes } from "@/modules/estoque";
import { baixar, novaRemessa } from "@/modules/estoque/actions";
import { brl, dataHora } from "@/shared/format";
import { Aviso } from "@/shared/ui/aviso";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Estoque({ searchParams }: { searchParams: Promise<{ baixa?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const { baixa } = await searchParams;
  const db = getDb();
  const [unidades, remessas, movimentacoes] = await Promise.all([listarUnidades(db), listarRemessas(db), ultimasMovimentacoes(db)]);

  return (
    <div className="cascata space-y-8">
      <Titulo sobre="Remessas e movimentações">estoque</Titulo>
      {baixa === "ok" && <Aviso>Baixa registrada.</Aviso>}
      {baixa === "erro" && <Aviso tipo="erro">Baixa não registrada: não há essa quantidade de kits livres na unidade.</Aviso>}

      <Secao titulo="Remessas">
        <Tabela cabecalho={["Semestre", "Recebimento", "Valor unit.", "Obs."]} vazio="Nenhuma remessa registrada.">
          {remessas.map((r) => (
            <tr key={r.id}>
              <Celula1>{r.semestre}</Celula1>
              <td>{r.dataRecebimento}</td>
              <td>{brl(r.valorUnitarioCentavos)}</td>
              <td className="text-grafite/80">{r.observacao}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>

      <div className="space-y-4">
        <details className="gaveta painel">
          <summary>Registrar nova remessa</summary>
          <form action={novaRemessa} className="space-y-4 border-t border-dashed border-linha p-4">
            <div className="flex flex-wrap gap-3">
              <label className="space-y-1"><span className="rotulo block">Semestre</span>
                <input name="semestre" placeholder="2027-S2" required className="campo w-32" />
              </label>
              <label className="space-y-1"><span className="rotulo block">Recebimento</span>
                <input name="data" type="date" required className="campo" />
              </label>
              <label className="space-y-1"><span className="rotulo block">Valor unitário</span>
                <input name="valor" placeholder="48,90" className="campo w-32" />
              </label>
            </div>
            <fieldset>
              <legend className="rotulo mb-2">Quantidade por unidade</legend>
              <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {unidades.map((u) => (
                  <label key={u.id} className="flex items-center justify-between gap-2 border-b border-dotted border-linha pb-1">{u.nome}
                    <input name={`u_${u.id}`} type="number" min={0} defaultValue={0} className="campo w-20 text-right" />
                  </label>
                ))}
              </div>
            </fieldset>
            <button className="botao botao-foco">Registrar</button>
          </form>
        </details>

        {admin && (
          <details className="gaveta painel">
            <summary>Baixar kit por perda ou dano</summary>
            <form action={baixar} className="flex flex-wrap items-end gap-3 border-t border-dashed border-linha p-4">
              <label className="space-y-1"><span className="rotulo block">Unidade</span>
                <select name="unidadeId" required className="campo">
                  {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className="rotulo block">Quantidade</span>
                <input name="quantidade" type="number" min={1} defaultValue={1} required className="campo w-24" />
              </label>
              <label className="min-w-56 flex-1 space-y-1"><span className="rotulo block">Motivo</span>
                <input name="motivo" placeholder="Obrigatório" required className="campo w-full" />
              </label>
              <button className="botao botao-foco">Dar baixa</button>
            </form>
          </details>
        )}
      </div>

      <Secao titulo="Últimas movimentações">
        <Tabela cabecalho={["Quando", "Tipo", "Unidade", "Usuário", "Detalhe"]} vazio="Sem movimentações.">
          {movimentacoes.map((m) => (
            <tr key={m.id}>
              <Celula1><span className="whitespace-nowrap text-xs">{dataHora(m.criadoEm)}</span></Celula1>
              <td className="rotulo">{m.tipo}</td>
              <td>{m.unidade}</td>
              <td className="text-grafite/80">{m.usuario}</td>
              <td className="text-grafite/80">{m.detalhe}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
