import { getDb } from "@/db";
import { exigirUsuario } from "@/modules/auth/sessao";
import { economiaDesligamentos, rateioPorCentroDeCusto, resumoPorRemessa } from "@/modules/relatorios/queries";
import { TIPOS_EXPORTACAO, type TipoExportacao } from "@/modules/relatorios/exportacao";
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
    <div className="space-y-8">
      <Titulo>Relatórios</Titulo>
      <div className="flex flex-wrap gap-2">
        {TIPOS_EXPORTACAO.map((t) => (
          <a key={t} href={`/relatorios/csv?tipo=${t}`} className="rounded border bg-white px-2 py-1 text-sm">⬇ {ROTULO_EXPORTACAO[t]}</a>
        ))}
      </div>

      <Secao titulo="Economia por desligamentos">
        <div className="grid grid-cols-3 gap-4">
          <Cartao titulo="Kits liberados" valor={eco.liberados} />
          <Cartao titulo="Reaproveitados" valor={eco.reaproveitados} />
          <Cartao titulo="Valor que não precisou ser comprado" valor={brl(eco.valorReaproveitadoCentavos)} />
        </div>
      </Secao>

      <Secao titulo="Por semestre">
        <Tabela cabecalho={["Semestre", "Recebidos", "Em estoque", "Reservados", "Entregues", "Baixados"]}>
          {semestres.map((r) => (
            <tr key={r.semestre} className="border-t">
              <Celula1>{r.semestre}</Celula1><td>{r.recebidos}</td><td>{r.emEstoque}</td><td>{r.reservados}</td><td>{r.entregues}</td><td>{r.baixados}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>

      <Secao titulo={`Rateio de ${ano} por centro de custo / loja`}>
        <Tabela cabecalho={["Centro de custo / Loja", "Kits entregues", "Custo"]} vazio="Nenhuma entrega registrada.">
          {rateio.map((l) => (
            <tr key={l.centroDeCusto} className="border-t">
              <Celula1>{l.centroDeCusto}</Celula1><td>{l.total}</td><td>{brl(l.valorCentavos)}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </div>
  );
}
