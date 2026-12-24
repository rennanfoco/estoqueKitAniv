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
    <div className="cascata space-y-6">
      <Titulo sobre={`Fonte: ${lerConfigRh().provider}`}>sincronização com o RH</Titulo>
      <form action={sincronizarAgora}><button className="botao botao-foco">Sincronizar agora</button></form>
      <Tabela cabecalho={["Início", "Status", "Ativos", "Novos", "Desligados", "Obs./erro"]} vazio="Nenhuma sincronização ainda.">
        {sincronizacoes.map((l) => (
          <tr key={l.id}>
            <Celula1><span className="whitespace-nowrap text-xs">{dataHora(l.iniciadoEm)}</span></Celula1>
            <td>
              <span className={`selo ${l.status === "erro" ? "bg-foco/10 [--marcador:var(--color-foco)]" : "bg-mata/12 [--marcador:var(--color-mata)]"}`}>
                {l.status ?? "em andamento"}
              </span>
            </td>
            <td className="font-semibold">{l.ativos}</td>
            <td>{l.criados}</td>
            <td>{l.desligados}</td>
            <td className="text-xs text-grafite/80">{l.erro}</td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
