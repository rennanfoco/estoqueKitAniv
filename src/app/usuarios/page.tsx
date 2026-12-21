import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { alternarUsuario, criarUsuario } from "@/modules/usuarios/actions";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Usuarios() {
  await exigirAdmin();
  const usuarios = getDb().select().from(schema.usuarios).orderBy(asc(schema.usuarios.nome)).all();
  return (
    <div className="space-y-6">
      <Titulo>Usuários</Titulo>
      <Tabela cabecalho={["Nome", "E-mail", "Papel", "Ativo", ""]}>
        {usuarios.map((u) => (
          <tr key={u.id} className="border-t">
            <Celula1>{u.nome}</Celula1><td>{u.email}</td><td>{u.papel}</td><td>{u.ativo ? "sim" : "não"}</td>
            <td>
              <form action={alternarUsuario}>
                <input type="hidden" name="id" value={u.id} />
                <button className="rounded border px-2 py-1">{u.ativo ? "Desativar" : "Ativar"}</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabela>
      <form action={criarUsuario} className="flex flex-wrap gap-2 rounded-lg border bg-white p-4 text-sm">
        <input name="nome" placeholder="Nome" required className="rounded border p-1" />
        <input name="email" type="email" placeholder="E-mail" required className="rounded border p-1" />
        <input name="senha" type="password" placeholder="Senha (8+)" minLength={8} required className="rounded border p-1" />
        <select name="papel" className="rounded border p-1"><option value="operador">Operador</option><option value="admin">Admin</option></select>
        <button className="rounded bg-gray-900 px-3 py-1 text-white">Criar</button>
      </form>
    </div>
  );
}
