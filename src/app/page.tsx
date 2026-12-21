import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { deficitPorUnidade, nomesDasUnidades, periodoPlanejado, saldoPorUnidade } from "@/modules/estoque";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  await exigirUsuario();
  const db = getDb();
  const periodo = periodoPlanejado(db);
  const nomes = nomesDasUnidades(db);
  const saldos = saldoPorUnidade(db);
  const total = (k: "emEstoque" | "reservado" | "entregue" | "baixado") => saldos.reduce((n, s) => n + s[k], 0);
  const faltam = deficitPorUnidade(db, periodo.ano, periodo.semestre).filter((d) => d.saldo < 0);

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
