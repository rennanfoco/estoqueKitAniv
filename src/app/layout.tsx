import type { Metadata } from "next";
import Link from "next/link";
import { usuarioAtual } from "@/modules/auth/sessao";
import { sair } from "@/modules/auth/actions";
import "./globals.css";

export const metadata: Metadata = { title: "Kits de Aniversário", description: "Controle de estoque dos kits de aniversário" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await usuarioAtual();
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        <nav className="flex items-center gap-6 border-b bg-white px-6 py-3 text-sm font-medium">
          <span className="font-bold">🎁 Kits de Aniversário</span>
          {u && (<>
            <Link href="/">Dashboard</Link>
            <Link href="/aniversariantes">Aniversariantes</Link>
            <Link href="/estoque">Estoque</Link>
            <Link href="/relatorios">Relatórios</Link>
            {u.papel === "admin" && (<><Link href="/sync">Sincronização RH</Link><Link href="/usuarios">Usuários</Link><Link href="/unidades">Unidades</Link></>)}
            <form action={sair} className="ml-auto flex items-center gap-2 font-normal">
              <Link href="/conta" className="text-gray-500 underline" title="Minha conta / trocar senha">{u.nome} ({u.papel})</Link><button className="underline">Sair</button>
            </form>
          </>)}
        </nav>
        <main className="mx-auto max-w-6xl p-6">{children}</main>
      </body>
    </html>
  );
}
