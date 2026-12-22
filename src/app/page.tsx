import Link from "next/link";
import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { proximosAniversariantes } from "@/modules/colaboradores/proximos";
import { carregarBase, doIndice, estoqueHoje, previsaoPorUnidade, rotulo } from "@/modules/estoque";
import { MESES_ABREV } from "@/shared/format";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const DIAS = 15;
const MAXIMO = 20;
const linkDoMes = (data: string) => `/aniversariantes?ano=${Number(data.slice(0, 4))}&mes=${Number(data.slice(5, 7))}`;

export default async function Dashboard() {
  await exigirUsuario();
  const db = getDb();
  const [base, proximos] = await Promise.all([carregarBase(db), proximosAniversariantes(db, DIAS)]);
  const semestre = rotulo(doIndice(base.foco));
  const linhas = previsaoPorUnidade(base, base.foco);
  const faltam = linhas.filter((l) => l.saldo < 0).sort((a, b) => a.saldo - b.saldo);
  const soma = (f: (l: (typeof linhas)[number]) => number) => linhas.reduce((n, l) => n + f(l), 0);
  const meses = [...new Set(proximos.map((p) => p.data.slice(0, 7)))];

  return (
    <div className="cascata space-y-9">
      <Titulo sobre={`Semestre ${semestre}`}>dashboard</Titulo>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Cartao titulo="Em estoque hoje" valor={[...estoqueHoje(base).values()].reduce((n, e) => n + e.quantidade, 0)} />
        <Cartao titulo="Aniversariantes" valor={soma((l) => l.aniversariantes)} tom="sol" />
        <Cartao titulo="Já entregues" valor={soma((l) => l.entregues)} tom="mata" />
        <Cartao titulo="Falta comprar" valor={soma((l) => Math.max(0, -l.saldo))} tom="foco" />
      </div>

      <Secao titulo="Onde vai faltar kit" acao={<Link href="/estoque" className="botao">Ver todas as unidades</Link>}>
        {faltam.length === 0 ? (
          <p className="painel border-l-8 border-l-mata px-4 py-3 text-sm">Nenhuma unidade com falta em {semestre}.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {faltam.map((l) => (
              <li key={l.unidadeId ?? "sem-unidade"} className="painel flex items-center gap-4 p-3">
                <span className="text-3xl font-extrabold tabular-nums text-foco">−{-l.saldo}</span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{l.unidade}</span>
                  <span className="text-grafite/80">{l.aniversariantes} aniversariantes · {l.temos} kits</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao
        titulo={`Próximos ${DIAS} dias`}
        acao={meses.map((m) => (
          <Link key={m} href={linkDoMes(`${m}-01`)} className="botao">
            Abrir {MESES_ABREV[Number(m.slice(5)) - 1]}/{m.slice(0, 4)}
          </Link>
        ))}
      >
        {proximos.length > 0 && <p className="text-sm text-grafite/80">{proximos.length} aniversariante(s) no período.</p>}
        <Tabela cabecalho={["Data", "Nome", "Unidade"]} vazio="Nenhum aniversariante no período.">
          {proximos.slice(0, MAXIMO).map((p) => (
            <tr key={p.id}>
              <Celula1>{p.data.slice(8)}/{p.data.slice(5, 7)}</Celula1>
              <td className="font-medium">{p.nome}</td>
              <td className="text-grafite/80">{p.unidade ?? "—"}</td>
            </tr>
          ))}
        </Tabela>
        {proximos.length > MAXIMO && <p className="text-xs text-grafite/80">Mais {proximos.length - MAXIMO} na tela Aniversariantes.</p>}
      </Secao>
    </div>
  );
}
