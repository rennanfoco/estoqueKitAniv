import { exigirUsuario } from "@/modules/auth/sessao";
import { trocarMinhaSenha } from "@/modules/usuarios/actions";
import { Aviso } from "@/shared/ui/aviso";
import { Titulo } from "@/shared/ui/secao";

export const dynamic = "force-dynamic";

const MENSAGEM: Record<string, string> = {
  ok: "Senha alterada.",
  atual: "A senha atual não confere.",
  curta: "A nova senha precisa de pelo menos 8 caracteres.",
  diferente: "A confirmação não é igual à nova senha.",
};

export default async function Conta({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const u = await exigirUsuario();
  const { senha } = await searchParams;
  return (
    <div className="cascata max-w-sm space-y-6">
      <Titulo sobre={u.email}>minha conta</Titulo>
      {senha && MENSAGEM[senha] && <Aviso tipo={senha === "ok" ? "ok" : "erro"}>{MENSAGEM[senha]}</Aviso>}
      <form action={trocarMinhaSenha} className="painel space-y-3 p-4">
        <label className="block space-y-1"><span className="rotulo">Senha atual</span>
          <input name="atual" type="password" required autoComplete="current-password" className="campo w-full" />
        </label>
        <label className="block space-y-1"><span className="rotulo">Nova senha (8+)</span>
          <input name="nova" type="password" minLength={8} required autoComplete="new-password" className="campo w-full" />
        </label>
        <label className="block space-y-1"><span className="rotulo">Repita a nova senha</span>
          <input name="confirmacao" type="password" minLength={8} required autoComplete="new-password" className="campo w-full" />
        </label>
        <button className="botao botao-foco">Trocar senha</button>
      </form>
    </div>
  );
}
