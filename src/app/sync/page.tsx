import { getDb } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { sincronizarAgora } from "@/modules/rh/actions";
import { lerConfigRh } from "@/modules/rh/config";
import { ultimasSincronizacoes } from "@/modules/rh/queries";
import { dataHora } from "@/shared/format";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Sync() {
  await exigirAdmin();
  const sincronizacoes = await ultimasSincronizacoes(getDb());
  return (
    <div className="space-y-6">
      <Titulo>Sincronização com o RH</Titulo>
      <p className="text-sm text-gray-600">Fonte atual: <b>{lerConfigRh().provider}</b> (configure no <code>.env</code>).</p>
      <form action={sincronizarAgora}><button className="rounded bg-gray-900 px-3 py-2 text-white">Sincronizar agora</button></form>
      <Tabela cabecalho={["Início", "Status", "Novos", "Atualizados", "Desligados", "Obs./erro"]} vazio="Nenhuma sincronização ainda.">
        {sincronizacoes.map((l) => (
          <tr key={l.id} className="border-t">
            <Celula1>{dataHora(l.iniciadoEm)}</Celula1><td>{l.status ?? "..."}</td><td>{l.criados}</td><td>{l.atualizados}</td><td>{l.desligados}</td><td>{l.erro}</td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
