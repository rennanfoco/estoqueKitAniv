"use client";
import { useActionState } from "react";
import { entrar, type EstadoLogin } from "@/modules/auth/actions";

const INICIAL: EstadoLogin = { erro: null, email: "" };

export default function Login() {
  const [estado, acao, pendente] = useActionState(entrar, INICIAL);
  return (
    <form action={acao} className="mx-auto mt-24 max-w-sm space-y-3 rounded-lg border bg-white p-6">
      <h1 className="text-xl font-bold">Entrar</h1>
      <input name="email" type="email" placeholder="E-mail" required autoFocus defaultValue={estado.email}
        key={estado.email} className="w-full rounded border p-2" />
      <input name="senha" type="password" placeholder="Senha" required className="w-full rounded border p-2" />
      {estado.erro && <p className="text-sm text-red-600">{estado.erro}</p>}
      <button disabled={pendente} className="w-full rounded bg-gray-900 p-2 text-white">Entrar</button>
    </form>
  );
}
