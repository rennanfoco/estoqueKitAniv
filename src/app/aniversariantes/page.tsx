import Link from "next/link";
import { getDb } from "@/db";
import { ehAdmin, exigirUsuario } from "@/modules/auth/sessao";
import { desligar, importarColaboradores } from "@/modules/colaboradores/actions";
import { aniversariantesDoMes } from "@/modules/colaboradores/queries";
import { carregarBase, doIndice, listarUnidades } from "@/modules/estoque";
import { hojeSp, MESES_ABREV } from "@/shared/format";
import { Titulo } from "@/shared/ui/secao";
import { Selo } from "@/shared/ui/selo";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Aniversariantes({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string; unidade?: string }> }) {
  const admin = ehAdmin(await exigirUsuario());
  const params = await searchParams;
  const hoje = hojeSp();
  const db = getDb();
  const foco = doIndice((await carregarBase(db)).foco);
  const ano = Number(params.ano) || foco.ano;
  const mesPadrao = ano === hoje.ano ? hoje.mes : ano === foco.ano && foco.semestre === 2 ? 7 : 1;
  const mes = Math.min(12, Math.max(1, Number(params.mes) || mesPadrao));
  const unidade = Number(params.unidade) || undefined;
  const [todos, unidades] = await Promise.all([aniversariantesDoMes(db, mes, ano), listarUnidades(db)]);
  const lista = unidade ? todos.filter((c) => c.unidadeId === unidade) : todos;
  const comKit = lista.filter((c) => c.kit === "entregue" || c.kit === "a_receber").length;
  const filtro = unidade ? `&unidade=${unidade}` : "";

  return (
    <div className="cascata space-y-5">
      <Titulo sobre={`${lista.length} aniversariante(s) · ${comKit} com kit`}>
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

      <form method="get" className="flex items-center gap-2">
        <input type="hidden" name="ano" value={ano} />
        <input type="hidden" name="mes" value={mes} />
        <select key={unidade ?? "todas"} name="unidade" aria-label="Unidade" defaultValue={unidade ?? ""} className="campo">
          <option value="">Todas as unidades</option>
          {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
        <button className="botao">Filtrar</button>
      </form>

      <Tabela cabecalho={["Dia", "Nome", "Kit", ""]} vazio="Nenhum aniversariante neste mês.">
        {lista.map((c) => (
          <tr key={c.id}>
            <Celula1><span className="text-lg">{c.dia}</span></Celula1>
            <td>
              <span className="block min-w-36 font-semibold">{c.nome}</span>
              <span className="text-xs text-grafite/80">
                {c.unidade ?? "Sem unidade"}{c.status === "desligado" ? " · desligado" : ""}
              </span>
            </td>
            <td><Selo situacao={c.kit} /></td>
            <td className="text-right">
              {admin && c.status === "ativo" && (
                <form action={desligar}>
                  <input type="hidden" name="colaboradorId" value={c.id} />
                  <button className="botao-leve">Desligar</button>
                </form>
              )}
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
