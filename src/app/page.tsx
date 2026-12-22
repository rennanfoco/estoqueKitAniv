import Link from "next/link";
import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { proximosAniversariantes } from "@/modules/colaboradores/proximos";
import { economiaDesligamentos, ultimosLiberados } from "@/modules/relatorios/queries";
import { deficitPorUnidade, nomesDasUnidades, periodoPlanejado, saldoPorUnidade } from "@/modules/estoque";
import { dataHora } from "@/shared/format";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const DIAS = 15;
const MAXIMO = 20;
const SITUACAO = { sem_kit: "Sem kit", reservado: "Reservado", entregue: "Entregue" } as const;
const diaMes = (data: string) => `${data.slice(8)}/${data.slice(5, 7)}`;
const linkDoMes = (data: string) => `/aniversariantes?ano=${Number(data.slice(0, 4))}&mes=${Number(data.slice(5, 7))}`;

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
  const total = (k: "emEstoque" | "reservado" | "entregue" | "baixado") => saldos.reduce((n, s) => n + s[k], 0);
  const faltam = deficit.filter((d) => d.saldo < 0);

  return (
    <div className="space-y-8">
      <Titulo>Dashboard</Titulo>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Cartao titulo="Em estoque" valor={total("emEstoque")} />
        <Cartao titulo="Reservados" valor={total("reservado")} />
        <Cartao titulo="Entregues" valor={total("entregue")} />
        <Cartao titulo="Baixados" valor={total("baixado")} />
      </div>

      <Secao titulo={`Alertas de ${periodo.ano}-S${periodo.semestre}`}>
        {faltam.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma unidade com déficit entre os aniversariantes do semestre.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {faltam.map((d) => (
              <li key={d.unidadeId ?? "sem-unidade"} className="rounded border border-red-200 bg-red-50 px-3 py-2">
                {d.unidadeId ? nomes.get(d.unidadeId) : "Sem unidade"}: faltam {-d.saldo} kit(s) ({d.semKit} sem kit, {d.livres} livres)
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo={`Próximos aniversariantes (${DIAS} dias)`}>
        {proximos.length > 0 && (
          <p className="text-sm text-gray-600">
            {proximos.length} no período, {semKit} sem kit.{" "}
            {meses.map((m) => (
              <Link key={m} href={linkDoMes(`${m}-01`)} className="mr-2 underline">Abrir {m.slice(5)}/{m.slice(0, 4)}</Link>
            ))}
          </p>
        )}
        <Tabela cabecalho={["Data", "Nome", "Unidade", "Kit"]} vazio="Nenhum aniversariante no período.">
          {proximos.slice(0, MAXIMO).map((p) => (
            <tr key={p.id} className="border-t">
              <Celula1>{diaMes(p.data)}</Celula1>
              <td>{p.nome}</td>
              <td>{p.unidade ?? "—"}</td>
              <td className={p.situacao === "sem_kit" ? "text-red-700" : ""}>{SITUACAO[p.situacao]}</td>
            </tr>
          ))}
        </Tabela>
        {proximos.length > MAXIMO && <p className="text-xs text-gray-500">Mais {proximos.length - MAXIMO} na tela Aniversariantes.</p>}
      </Secao>

      <Secao titulo="Kits liberados por desligamento">
        {economia.liberados > 0 && (
          <p className="text-sm text-gray-600">{economia.liberados} liberado(s) no total, {economia.reaproveitados} reaproveitado(s).</p>
        )}
        <Tabela cabecalho={["Quando", "Unidade", "Situação"]} vazio="Nenhum kit liberado ainda.">
          {liberados.map((l) => (
            <tr key={`${l.kitId}-${l.liberadoEm}`} className="border-t">
              <Celula1>{dataHora(l.liberadoEm)}</Celula1>
              <td>{l.unidade}</td>
              <td>{l.reaproveitado ? "Reaproveitado" : "Aguardando"}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>

      <Secao titulo="Saldo por unidade">
        <Tabela cabecalho={["Unidade", "Em estoque", "Reservado", "Entregue", "Baixado"]} vazio="Sem remessas cadastradas.">
          {saldos.map((s) => (
            <tr key={s.unidadeId} className="border-t">
              <Celula1>{nomes.get(s.unidadeId)}</Celula1>
              <td>{s.emEstoque}</td><td>{s.reservado}</td><td>{s.entregue}</td><td>{s.baixado}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
