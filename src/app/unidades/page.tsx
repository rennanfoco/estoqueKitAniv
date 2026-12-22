import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { salvarUnidade } from "@/modules/unidades/actions";
import { TIPOS_UNIDADE } from "@/modules/unidades/service";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

const ROTULO = { matriz: "Matriz", loja: "Loja", outro: "Outro" } as const;

export default async function Unidades() {
  await exigirAdmin();
  const unidades = await getDb().select().from(schema.unidades).orderBy(asc(schema.unidades.codigo));
  return (
    <div className="cascata space-y-6">
      <Titulo sobre={`${unidades.length} cadastradas`}>unidades</Titulo>
      <p className="text-sm text-grafite/80">O código não pode ser alterado: é por ele que os nomes vindos do RH são associados.</p>
      <Tabela cabecalho={["Código", "Nome e tipo"]} vazio="Nenhuma unidade cadastrada.">
        {unidades.map((u) => (
          <tr key={u.id}>
            <Celula1>{u.codigo}</Celula1>
            <td>
              <form action={salvarUnidade} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input name="nome" aria-label={`Nome da unidade ${u.codigo}`} defaultValue={u.nome} required className="campo min-w-56" />
                <select name="tipo" aria-label={`Tipo da unidade ${u.codigo}`} defaultValue={u.tipo} className="campo">
                  {TIPOS_UNIDADE.map((t) => <option key={t} value={t}>{ROTULO[t]}</option>)}
                </select>
                <button className="botao">Salvar</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
