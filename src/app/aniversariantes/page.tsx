import Link from "next/link";
import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { desligar, importarColaboradores } from "@/modules/colaboradores/actions";
import { aniversariantesDoMes } from "@/modules/colaboradores/queries";
import { listarUnidades, periodoPlanejado } from "@/modules/estoque";
import { cancelar, desfazer, entregar, reservar, reservarTodos } from "@/modules/estoque/actions";
import { hojeSp, MESES_ABREV } from "@/shared/format";
import { Aviso } from "@/shared/ui/aviso";
import { Titulo } from "@/shared/ui/secao";
import { Selo } from "@/shared/ui/selo";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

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
    <div className="cascata space-y-5">
      <Titulo sobre={`${lista.length} aniversariante(s) · ${pendentes} sem kit`}>
        aniversariantes de {MESES_ABREV[mes - 1].toLowerCase()}/{ano}
      </Titulo>

      <div className="painel space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rotulo mr-1">Ano</span>
          {[ano - 1, ano, ano + 1].map((a) => (
            <Link key={a} href={`/aniversariantes?ano=${a}&mes=${mes}${filtro}`} className={`aba ${a === ano ? "aba-ativa" : ""}`}>{a}</Link>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1 border-t border-dashed border-linha pt-3 text-center lg:grid-cols-12">
          {MESES_ABREV.map((m, i) => (
            <Link key={m} href={`/aniversariantes?ano=${ano}&mes=${i + 1}${filtro}`} aria-current={i + 1 === mes ? "page" : undefined}
              className={`aba ${i + 1 === mes ? "aba-ativa" : ""}`}>{m}</Link>
          ))}
        </div>
      </div>

      {params.reservados != null && (
        <Aviso>{Number(params.reservados)} kit(s) reservado(s); {Number(params.semKit)} aniversariante(s) sem kit disponível na unidade.</Aviso>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form method="get" className="flex items-center gap-2">
          <input type="hidden" name="ano" value={ano} />
          <input type="hidden" name="mes" value={mes} />
          <select key={unidade ?? "todas"} name="unidade" aria-label="Unidade" defaultValue={unidade ?? ""} className="campo">
            <option value="">Todas as unidades</option>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
          <button className="botao">Filtrar</button>
        </form>
        {pendentes > 0 && (
          <form action={reservarTodos}>
            <input type="hidden" name="ano" value={ano} />
            <input type="hidden" name="mes" value={mes} />
            <input type="hidden" name="unidadeId" value={unidade ?? ""} />
            <button className="botao botao-foco">Reservar todos ({pendentes} sem kit)</button>
          </form>
        )}
      </div>

      <Tabela cabecalho={["Dia", "Nome", "Situação", "Ação"]} vazio="Nenhum aniversariante neste mês.">
        {lista.map((c) => (
          <tr key={c.id}>
            <Celula1><span className="text-lg">{c.dia}</span></Celula1>
            <td>
              <span className="block min-w-36 font-semibold">{c.nome}</span>
              <span className="text-xs text-grafite/80">{c.unidade ?? "Sem unidade"}</span>
            </td>
            <td><Selo situacao={c.status === "desligado" ? "desligado" : (c.atribuicao?.status ?? "sem_kit")} /></td>
            <td>
              <div className="flex items-center justify-end gap-1">
                {c.status === "ativo" && !c.atribuicao && (
                  <form action={reservar} className="flex items-center gap-2">
                    <input type="hidden" name="colaboradorId" value={c.id} />
                    <input type="hidden" name="ano" value={ano} />
                    <label className="flex items-center gap-1 whitespace-nowrap text-xs text-grafite/80">
                      <input type="checkbox" name="outraUnidade" className="accent-foco" /> outra unid.
                    </label>
                    <button className="botao botao-foco">Reservar</button>
                  </form>
                )}
                {c.atribuicao?.status === "reservado" && (
                  <>
                    <form action={entregar}>
                      <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                      <button className="botao botao-ok">Entregar</button>
                    </form>
                    <form action={cancelar}>
                      <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                      <button className="botao-leve">Cancelar reserva</button>
                    </form>
                  </>
                )}
                {admin && c.atribuicao?.status === "entregue" && (
                  <form action={desfazer}>
                    <input type="hidden" name="atribuicaoId" value={c.atribuicao.id} />
                    <button className="botao-leve">Desfazer entrega</button>
                  </form>
                )}
                {admin && c.status === "ativo" && (
                  <form action={desligar}>
                    <input type="hidden" name="colaboradorId" value={c.id} />
                    <button className="botao-leve hover:text-foco-escuro">Desligar</button>
                  </form>
                )}
              </div>
            </td>
          </tr>
        ))}
      </Tabela>

      {admin && (
        <details className="gaveta painel">
          <summary>Importar colaboradores por CSV</summary>
          <form action={importarColaboradores} className="space-y-3 border-t border-dashed border-linha p-4">
            <p className="text-xs text-grafite/80">Formato: idRh;nome;nascimento (DD/MM/AAAA);código da unidade (ex.: SAO10, MATRIZ);área</p>
            <textarea name="csv" rows={6} aria-label="Conteúdo do CSV" className="campo w-full text-xs" />
            <button className="botao botao-foco">Importar</button>
          </form>
        </details>
      )}
    </div>
  );
}
