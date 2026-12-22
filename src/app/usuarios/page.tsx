import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { exigirAdmin } from "@/modules/auth/sessao";
import { alternarUsuario, criarUsuario, redefinirSenhaDe } from "@/modules/usuarios/actions";
import { Aviso } from "@/shared/ui/aviso";
import { Secao, Titulo } from "@/shared/ui/secao";
import { Tabela } from "@/shared/ui/tabela";

export const dynamic = "force-dynamic";

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  await exigirAdmin();
  const { senha } = await searchParams;
  const usuarios = await getDb().select().from(schema.usuarios).orderBy(asc(schema.usuarios.nome));
  return (
    <div className="cascata space-y-6">
      <Titulo sobre="Quem acessa o sistema">usuários</Titulo>
      {senha === "ok" && <Aviso>Senha redefinida.</Aviso>}
      {senha === "erro" && <Aviso tipo="erro">Senha não redefinida: use pelo menos 8 caracteres.</Aviso>}

      <Tabela cabecalho={["Usuário", "Papel", "Situação", "Nova senha", ""]}>
        {usuarios.map((u) => (
          <tr key={u.id}>
            <td>
              <span className="block font-semibold">{u.nome}</span>
              <span className="text-xs text-grafite/80">{u.email}</span>
            </td>
            <td className="rotulo">{u.papel}</td>
            <td>
              <span className={`selo ${u.ativo ? "bg-mata/12 [--marcador:var(--color-mata)]" : "bg-linha/60 [--marcador:var(--color-grafite)]"}`}>
                {u.ativo ? "Ativo" : "Inativo"}
              </span>
            </td>
            <td>
              <form action={redefinirSenhaDe} className="flex gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input name="senha" type="password" aria-label={`Nova senha de ${u.nome}`} placeholder="8+ caracteres" minLength={8} required autoComplete="new-password" className="campo w-36" />
                <button className="botao">Redefinir</button>
              </form>
            </td>
            <td className="text-right">
              <form action={alternarUsuario}>
                <input type="hidden" name="id" value={u.id} />
                <button className="botao-leve">{u.ativo ? "Desativar" : "Ativar"}</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabela>

      <Secao titulo="Novo usuário">
        <form action={criarUsuario} className="painel flex flex-wrap items-end gap-3 p-4">
          <label className="space-y-1"><span className="rotulo block">Nome</span><input name="nome" required className="campo" /></label>
          <label className="space-y-1"><span className="rotulo block">E-mail</span><input name="email" type="email" required className="campo" /></label>
          <label className="space-y-1"><span className="rotulo block">Senha</span><input name="senha" type="password" placeholder="8+ caracteres" minLength={8} required autoComplete="new-password" className="campo" /></label>
          <label className="space-y-1"><span className="rotulo block">Papel</span>
            <select name="papel" className="campo"><option value="operador">Operador</option><option value="admin">Admin</option></select>
          </label>
          <button className="botao botao-foco">Criar</button>
        </form>
      </Secao>
    </div>
  );
}
