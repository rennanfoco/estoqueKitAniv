import Link from "next/link";
import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { proximosAniversariantes } from "@/modules/colaboradores/proximos";
import { deficitPorUnidade, nomesDasUnidades, periodoPlanejado, saldoPorUnidade } from "@/modules/estoque";
import { economiaDesligamentos, ultimosLiberados } from "@/modules/relatorios/queries";
import { dataHora, MESES_ABREV } from "@/shared/format";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Selo } from "@/shared/ui/selo";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const DIAS = 15;
const MAXIMO = 20;
const linkDoMes = (data: string) => `/aniversariantes?ano=${Number(data.slice(0, 4))}&mes=${Number(data.slice(5, 7))}`;

const FAIXAS = [
  { chave: "emEstoque", rotulo: "Em estoque", cor: "bg-grafite" },
  { chave: "reservado", rotulo: "Reservados", cor: "bg-sol" },
  { chave: "entregue", rotulo: "Entregues", cor: "bg-mata" },
  { chave: "baixado", rotulo: "Baixados", cor: "bg-foco" },
] as const;

type Contagem = Record<(typeof FAIXAS)[number]["chave"], number>;

/** Barra proporcional à situação dos kits (decorativa: os números aparecem ao lado). */
function Composicao({ valores, className = "h-2" }: { valores: Contagem; className?: string }) {
  return (
    <div aria-hidden className={`flex overflow-hidden rounded-full bg-linha/50 ${className}`}>
      {FAIXAS.map((f) => valores[f.chave] > 0 && <span key={f.chave} className={f.cor} style={{ flexGrow: valores[f.chave] }} />)}
    </div>
  );
}

export default async function Dashboard() {
  await exigirUsuario();
  const db = getDb();
  const periodo = await periodoPlanejado(db);
  const [nomes, saldos, deficit, proximos, liberados, economia] = await Promise.all([
    nomesDasUnidades(db),
    saldoPorUnidade(db),
    deficitPorUnidade(db, periodo.ano, periodo.semestre),
    proximosAniversariantes(db, DIAS),
    ultimosLiberados(db),
    economiaDesligamentos(db),
  ]);
  const semKit = proximos.filter((p) => p.situacao === "sem_kit").length;
  const meses = [...new Set(proximos.map((p) => p.data.slice(0, 7)))];
  const total = Object.fromEntries(FAIXAS.map((f) => [f.chave, saldos.reduce((n, s) => n + s[f.chave], 0)])) as Contagem;
  const faltam = deficit.filter((d) => d.saldo < 0).sort((a, b) => a.saldo - b.saldo);

  return (
    <div className="cascata space-y-9">
      <Titulo sobre={`Remessa ${periodo.ano}-S${periodo.semestre}`}>dashboard</Titulo>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Cartao titulo="Em estoque" valor={total.emEstoque} tom="grafite" />
          <Cartao titulo="Reservados" valor={total.reservado} tom="sol" />
          <Cartao titulo="Entregues" valor={total.entregue} tom="mata" />
          <Cartao titulo="Baixados" valor={total.baixado} tom="foco" />
        </div>
        <Composicao valores={total} className="h-3" />
      </div>

      <Secao titulo="Onde vai faltar kit">
        {faltam.length === 0 ? (
          <p className="painel border-l-8 border-l-mata px-4 py-3 text-sm">
            Nenhuma unidade com déficit entre os aniversariantes do semestre.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {faltam.map((d) => (
              <li key={d.unidadeId ?? "sem-unidade"} className="painel flex items-center gap-4 p-3">
                <span className="text-3xl font-extrabold tabular-nums text-foco">−{-d.saldo}</span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{d.unidadeId ? nomes.get(d.unidadeId) : "Sem unidade"}</span>
                  <span className="text-grafite/80">{d.semKit} sem kit · {d.livres} livres</span>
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
        {proximos.length > 0 && (
          <p className="text-sm text-grafite/80">{proximos.length} aniversariante(s) no período, {semKit} sem kit.</p>
        )}
        <Tabela cabecalho={["Data", "Nome", "Unidade", "Kit"]} vazio="Nenhum aniversariante no período.">
          {proximos.slice(0, MAXIMO).map((p) => (
            <tr key={p.id}>
              <Celula1>{p.data.slice(8)}/{p.data.slice(5, 7)}</Celula1>
              <td className="font-medium">{p.nome}</td>
              <td className="text-grafite/80">{p.unidade ?? "—"}</td>
              <td><Selo situacao={p.situacao} /></td>
            </tr>
          ))}
        </Tabela>
        {proximos.length > MAXIMO && <p className="text-xs text-grafite/80">Mais {proximos.length - MAXIMO} na tela Aniversariantes.</p>}
      </Secao>

      <Secao titulo="Liberados por desligamento">
        {economia.liberados > 0 && (
          <p className="text-sm text-grafite/80">{economia.liberados} liberado(s) no total, {economia.reaproveitados} reaproveitado(s).</p>
        )}
        <Tabela cabecalho={["Quando", "Unidade", "Situação"]} vazio="Nenhum kit liberado ainda.">
          {liberados.map((l) => (
            <tr key={`${l.kitId}-${l.liberadoEm}`}>
              <Celula1>{dataHora(l.liberadoEm)}</Celula1>
              <td>{l.unidade}</td>
              <td>{l.reaproveitado ? "Reaproveitado" : "Aguardando"}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>

      <Secao
        titulo="Saldo por unidade"
        acao={
          <ul className="flex flex-wrap gap-x-4 text-xs text-grafite/80">
            {FAIXAS.map((f) => (
              <li key={f.chave} className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded-full ${f.cor}`} />{f.rotulo}</li>
            ))}
          </ul>
        }
      >
        <Tabela cabecalho={["Unidade", "Composição", "Estoque", "Reserv.", "Entreg.", "Baix."]} vazio="Sem remessas cadastradas.">
          {saldos.map((s) => (
            <tr key={s.unidadeId}>
              <td className="font-semibold">{nomes.get(s.unidadeId)}</td>
              <td className="w-1/3 min-w-32"><Composicao valores={s} /></td>
              <td className="font-medium">{s.emEstoque}</td>
              <td>{s.reservado}</td>
              <td>{s.entregue}</td>
              <td>{s.baixado}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
