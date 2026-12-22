import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { alternarUsuario, criarUsuario, redefinirSenhaDe } from "@/modules/usuarios/actions";
import { Titulo } from "@/shared/ui/secao";
import { Celula1, Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  await exigirAdmin();
  const { senha } = await searchParams;
  const usuarios = await getDb().select().from(schema.usuarios).orderBy(asc(schema.usuarios.nome));
  return (
    <div className="space-y-6">
      <Titulo>Usuários</Titulo>
      {senha === "ok" && <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm">Senha redefinida.</p>}
      {senha === "erro" && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm">Senha não redefinida: use pelo menos 8 caracteres.</p>}
      <Tabela cabecalho={["Nome", "E-mail", "Papel", "Ativo", "Nova senha", ""]}>
        {usuarios.map((u) => (
          <tr key={u.id} className="border-t">
            <Celula1>{u.nome}</Celula1><td>{u.email}</td><td>{u.papel}</td><td>{u.ativo ? "sim" : "não"}</td>
            <td className="py-1">
              <form action={redefinirSenhaDe} className="flex gap-1">
                <input type="hidden" name="id" value={u.id} />
                <input name="senha" type="password" placeholder="8+ caracteres" minLength={8} required autoComplete="new-password" className="w-36 rounded border p-1" />
                <button className="rounded border px-2 py-1">Redefinir</button>
              </form>
            </td>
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
