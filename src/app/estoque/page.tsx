import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import Link from "next/link";
import {
  carregarBase, doIndice, estoqueHoje, indiceDe, lerPeriodo, listarRemessas, listarUnidades, previsaoPorUnidade, rotulo,
  ultimasMovimentacoes,
} from "@/modules/estoque";
import { ajustar, baixar, doar, novaRemessa } from "@/modules/estoque/actions";
import { brl, dataHora } from "@/shared/format";
import { Aviso } from "@/shared/ui/aviso";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Estoque({ searchParams }: { searchParams: Promise<{ baixa?: string; ajuste?: string; doacao?: string; sem?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const { baixa, ajuste, doacao, sem } = await searchParams;
  const db = getDb();
  const [unidades, remessas, movimentacoes, base] = await Promise.all([
    listarUnidades(db), listarRemessas(db), ultimasMovimentacoes(db), carregarBase(db),
  ]);
  const pedido = lerPeriodo(sem);
  const indice = Math.max(base.inicio, pedido ? indiceDe(pedido) : base.foco);
  const semestre = rotulo(doIndice(indice));
  const opcoes = Array.from({ length: Math.max(base.foco + 3, indice) - base.inicio + 1 }, (_, i) => base.inicio + i);
  const linhas = previsaoPorUnidade(base, indice);
  const hoje = estoqueHoje(base);
  const soma = (f: (l: (typeof linhas)[number]) => number) => linhas.reduce((n, l) => n + f(l), 0);
  const sobra = soma((l) => Math.max(0, l.saldo));
  const falta = soma((l) => Math.max(0, -l.saldo));
  const totalHoje = [...hoje.values()].reduce((n, e) => n + e.quantidade, 0);
  return (
    <div className="cascata space-y-8">
      <Titulo sobre="Sobra e falta por unidade, remessas e movimentações">estoque</Titulo>
      {baixa === "ok" && <Aviso>Baixa registrada.</Aviso>}
      {baixa === "erro" && <Aviso tipo="erro">Baixa não registrada: não há essa quantidade de kits livres na unidade.</Aviso>}

      {doacao === "ok" && <Aviso>Doação registrada.</Aviso>}
      {doacao === "invalido" && <Aviso tipo="erro">Doação não registrada: escolha duas unidades diferentes e uma quantidade inteira.</Aviso>}
      {doacao === "insuficiente" && <Aviso tipo="erro">Doação não registrada: a unidade de origem não tem essa quantidade de kits hoje.</Aviso>}

      {ajuste === "ok" && <Aviso>Quantidade atualizada.</Aviso>}
      {ajuste === "invalido" && <Aviso tipo="erro">Quantidade não alterada: informe um número inteiro a partir de zero.</Aviso>}
      {ajuste === "desatualizado" && <Aviso tipo="erro">Quantidade não alterada: o estoque da unidade mudou enquanto a tela estava aberta. Confira o número e tente de novo.</Aviso>}
      {ajuste === "sem_remessa" && <Aviso tipo="erro">Quantidade não alterada: registre a primeira remessa antes de adicionar kits.</Aviso>}

      <Secao titulo={`Sobra e falta em ${semestre}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rotulo mr-1">Semestre</span>
          {opcoes.map((i) => (
            <Link key={i} href={`/estoque?sem=${rotulo(doIndice(i))}`} aria-current={i === indice ? "page" : undefined}
              className={`aba ${i === indice ? "aba-ativa" : ""}`}>{rotulo(doIndice(i))}</Link>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cartao titulo="Em estoque hoje" valor={totalHoje} />
          <Cartao titulo="Aniversariantes" valor={soma((l) => l.aniversariantes)} tom="sol" />
          <Cartao titulo="Sobra" valor={sobra} tom="mata" />
          <Cartao titulo="Falta comprar" valor={falta} tom="foco" />
        </div>
        <p className="text-sm text-grafite/80">
          <b>Hoje</b> é o que a unidade tem agora; <b>Kits</b> é o disponível para o semestre. O kit sai do estoque sozinho no dia do aniversário. A sobra de um semestre abate a compra do seguinte, e cada unidade é contada separada.
          {admin && " Para corrigir o que a unidade tem hoje, troque o número e salve: aumentar cria kits, diminuir registra baixa."}
        </p>
        <Tabela cabecalho={["Unidade", "Hoje", "Kits", "Aniv.", "Entregues", "Resultado"]} vazio="Nenhuma unidade cadastrada.">
          {linhas.map((l) => {
            const atual = l.unidadeId == null ? 0 : (hoje.get(l.unidadeId)?.quantidade ?? 0);
            return (
              <tr key={l.unidadeId ?? "sem-unidade"}>
                <td className="font-semibold">{l.unidade}</td>
                <td>
                  {admin && l.unidadeId != null ? (
                    <form action={ajustar} className="flex items-center gap-2">
                      <input type="hidden" name="unidadeId" value={l.unidadeId} />
                      <input type="hidden" name="esperado" value={atual} />
                      <input type="hidden" name="sem" value={semestre} />
                      <input key={atual} name="quantidade" type="number" min={0} defaultValue={atual} required
                        aria-label={`Kits em estoque em ${l.unidade}`} className="campo w-16 text-right font-bold" />
                      <button className="botao">Salvar</button>
                    </form>
                  ) : (
                    <span className="text-base font-bold">{atual}</span>
                  )}
                </td>
                <td>{l.temos}</td>
                <td>{l.aniversariantes}</td>
                <td>{l.entregues}</td>
                <td>
                  <span className={`selo ${l.saldo < 0 ? "bg-foco/10 [--marcador:var(--color-foco)]" : l.saldo > 0 ? "bg-mata/12 [--marcador:var(--color-mata)]" : "bg-linha/60 [--marcador:var(--color-grafite)]"}`}>
                    {l.saldo < 0 ? `Faltam ${-l.saldo}` : l.saldo > 0 ? `Sobram ${l.saldo}` : "Na conta"}
                  </span>
                </td>
              </tr>
            );
          })}
        </Tabela>
      </Secao>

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
        {admin && (
          <details className="gaveta painel">
            <summary>Registrar nova remessa</summary>
            <form action={novaRemessa} className="space-y-4 border-t border-dashed border-linha p-4">
              <div className="flex flex-wrap gap-3">
                <label className="space-y-1"><span className="rotulo block">Semestre</span>
                  <input name="semestre" placeholder="2027-S2" pattern="[0-9]{4}-[Ss][12]" title="Ex.: 2027-S2" required className="campo w-32" />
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
        )}

        {admin && (
          <details className="gaveta painel">
            <summary>Doar kits para outra unidade</summary>
            <form action={doar} className="flex flex-wrap items-end gap-3 border-t border-dashed border-linha p-4">
              <label className="space-y-1"><span className="rotulo block">De</span>
                <select name="origem" required defaultValue="" className="campo">
                  <option value="" disabled>Unidade que doa</option>
                  {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome} ({hoje.get(u.id)?.quantidade ?? 0} hoje)</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className="rotulo block">Para</span>
                <select name="destino" required defaultValue="" className="campo">
                  <option value="" disabled>Unidade que recebe</option>
                  {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className="rotulo block">Quantidade</span>
                <input name="quantidade" type="number" min={1} defaultValue={1} required className="campo w-24" />
              </label>
              <button className="botao botao-foco">Doar</button>
            </form>
          </details>
        )}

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
