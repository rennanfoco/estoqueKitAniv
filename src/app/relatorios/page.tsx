import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { TIPOS_EXPORTACAO, type TipoExportacao } from "@/modules/relatorios/exportacao";
import { economiaDesligamentos, rateioPorCentroDeCusto, resumoPorRemessa } from "@/modules/relatorios/queries";
import { brl, hojeSp } from "@/shared/format";
import { Cartao } from "@/shared/ui/cartao";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const ROTULO_EXPORTACAO: Record<TipoExportacao, string> = {
  semestres: "Resumo por semestre",
  saldo: "Saldo por unidade",
  entregas: "Entregas",
  economia: "Economia por desligamento",
};

export default async function Relatorios() {
  await exigirUsuario();
  const db = getDb();
  const ano = hojeSp().ano;
  const [eco, semestres, rateio] = await Promise.all([economiaDesligamentos(db), resumoPorRemessa(db), rateioPorCentroDeCusto(db, ano)]);

  return (
    <div className="cascata space-y-8">
      <Titulo sobre="Números para prestar contas">relatórios</Titulo>

      <div className="painel flex flex-wrap items-center gap-3 p-3">
        <span className="rotulo">Exportar CSV</span>
        {TIPOS_EXPORTACAO.map((t) => (
          <a key={t} href={`/relatorios/csv?tipo=${t}`} className="botao">↓ {ROTULO_EXPORTACAO[t]}</a>
        ))}
      </div>

      <Secao titulo="Economia por desligamentos">
        <div className="grid gap-4 sm:grid-cols-3">
          <Cartao titulo="Kits liberados" valor={eco.liberados} tom="sol" />
          <Cartao titulo="Reaproveitados" valor={eco.reaproveitados} tom="mata" />
          <Cartao titulo="Não precisou comprar" valor={brl(eco.valorReaproveitadoCentavos)} tom="foco" />
        </div>
      </Secao>

      <Secao titulo="Por semestre">
        <Tabela cabecalho={["Semestre", "Recebidos", "Em estoque", "Reservados", "Entregues", "Baixados"]} vazio="Nenhuma remessa registrada.">
          {semestres.map((r) => (
            <tr key={r.semestre}>
              <Celula1>{r.semestre}</Celula1>
              {[r.recebidos, r.emEstoque, r.reservados, r.entregues, r.baixados].map((n, i) => <td key={i}>{n}</td>)}
            </tr>
          ))}
        </Tabela>
      </Secao>

      <Secao titulo={`Rateio de ${ano} por centro de custo / loja`}>
        <Tabela cabecalho={["Centro de custo / Loja", "Kits entregues", "Custo"]} vazio="Nenhuma entrega registrada.">
          {rateio.map((l) => (
            <tr key={l.centroDeCusto}>
              <td className="font-semibold">{l.centroDeCusto}</td>
              <td>{l.total}</td>
              <td>{brl(l.valorCentavos)}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
