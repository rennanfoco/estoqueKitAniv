import { exigirUsuario } from "@/modules/auth/sessao";
import { trocarMinhaSenha } from "@/modules/usuarios/actions";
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
    <div className="max-w-sm space-y-6">
      <Titulo>Minha conta</Titulo>
      <p className="text-sm text-gray-600">{u.email}</p>
      {senha && MENSAGEM[senha] && (
        <p className={`rounded border px-3 py-2 text-sm ${senha === "ok" ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>{MENSAGEM[senha]}</p>
      )}
      <form action={trocarMinhaSenha} className="space-y-3 rounded-lg border bg-white p-4 text-sm">
        <input name="atual" type="password" placeholder="Senha atual" required autoComplete="current-password" className="w-full rounded border p-2" />
        <input name="nova" type="password" placeholder="Nova senha (8+)" minLength={8} required autoComplete="new-password" className="w-full rounded border p-2" />
        <input name="confirmacao" type="password" placeholder="Repita a nova senha" minLength={8} required autoComplete="new-password" className="w-full rounded border p-2" />
        <button className="rounded bg-gray-900 px-3 py-1 text-white">Trocar senha</button>
      </form>
    </div>
  );
}
