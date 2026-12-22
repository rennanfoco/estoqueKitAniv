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
    <div className="space-y-6">
      <Titulo>Unidades</Titulo>
      <p className="text-sm text-gray-600">O código não pode ser alterado: é por ele que os nomes vindos do RH são associados.</p>
      <Tabela cabecalho={["Código", "Nome e tipo"]} vazio="Nenhuma unidade cadastrada.">
        {unidades.map((u) => (
          <tr key={u.id} className="border-t">
            <Celula1>{u.codigo}</Celula1>
            <td className="py-1">
              <form action={salvarUnidade} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input name="nome" defaultValue={u.nome} required className="rounded border p-1" />
                <select name="tipo" defaultValue={u.tipo} className="rounded border p-1">
                  {TIPOS_UNIDADE.map((t) => <option key={t} value={t}>{ROTULO[t]}</option>)}
                </select>
                <button className="rounded border px-2 py-1">Salvar</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
