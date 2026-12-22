"use client";
import { useActionState } from "react";
import { entrar, type EstadoLogin } from "@/modules/auth/actions";
import { Logo, Simbolo } from "@/shared/ui/marca";
import { Onda } from "@/shared/ui/onda";

const INICIAL: EstadoLogin = { erro: null, email: "" };

export default function Login() {
  const [estado, acao, pendente] = useActionState(entrar, INICIAL);
  return (
    <div className="flex min-h-screen flex-col bg-white md:grid md:grid-cols-[1.1fr_1fr]">
      <div className="relative flex flex-col items-center justify-center overflow-hidden bg-foco px-8 py-10 text-white">
        <Logo className="w-52 max-w-full md:w-80" />
        <p className="mt-12 hidden text-center text-3xl font-bold md:block">nós cuidamos de você</p>
        {/* isotipo no canto inferior direito, como pede o manual */}
        <Simbolo className="absolute bottom-8 right-8 hidden w-14 md:block" />
      </div>
      <Onda className="-mt-px h-8 w-full rotate-180 text-foco md:hidden" />

      <div className="flex items-center justify-center px-6 py-12">
        <form action={acao} className="cascata w-full max-w-sm space-y-4">
          <div className="traco">
            <h1 className="text-4xl font-extrabold text-foco">entrar</h1>
            <p className="mt-1 text-sm">Controle de kits de aniversário</p>
          </div>
          <label className="block space-y-1">
            <span className="rotulo">E-mail</span>
            <input name="email" type="email" required autoFocus autoComplete="username" defaultValue={estado.email}
              key={estado.email} className="campo w-full py-2.5" />
          </label>
          <label className="block space-y-1">
            <span className="rotulo">Senha</span>
            <input name="senha" type="password" required autoComplete="current-password" className="campo w-full py-2.5" />
          </label>
          {estado.erro && <p role="alert" className="rounded-lg bg-foco/8 px-3 py-2 text-sm font-semibold text-foco-escuro">{estado.erro}</p>}
          <button disabled={pendente} className="botao botao-foco w-full py-2.5 text-base">{pendente ? "Entrando…" : "Entrar"}</button>
        </form>
      </div>
    </div>
  );
}
