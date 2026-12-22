import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import Link from "next/link";
import { sair } from "@/modules/auth/actions";
import { usuarioAtual } from "@/modules/auth/sessao";
import { Logo } from "@/shared/ui/marca";
import { Navegacao } from "@/shared/ui/navegacao";
import "./globals.css";

const substituta = Nunito({ subsets: ["latin"], variable: "--fonte-substituta" });

export const metadata: Metadata = { title: "Kits de Aniversário · Foco", description: "Controle de estoque dos kits de aniversário" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await usuarioAtual();
  const grupos = [
    {
      titulo: "Operação",
      itens: [
        { href: "/", rotulo: "Dashboard" },
        { href: "/aniversariantes", rotulo: "Aniversariantes" },
        { href: "/estoque", rotulo: "Estoque" },
        { href: "/relatorios", rotulo: "Relatórios" },
      ],
    },
    ...(u?.papel === "admin"
      ? [{
          titulo: "Administração",
          itens: [
            { href: "/sync", rotulo: "Sincronização RH" },
            { href: "/usuarios", rotulo: "Usuários" },
            { href: "/unidades", rotulo: "Unidades" },
          ],
        }]
      : []),
  ];

  return (
    <html lang="pt-BR" className={substituta.variable}>
      <body className="min-h-screen antialiased">
        {u ? (
          <div className="md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]">
            <aside className="bg-foco text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:overflow-y-auto">
              <Link href="/" className="block px-7 pb-4 pt-6 md:pb-9 md:pt-8">
                <Logo className="h-12 w-auto md:h-16" />
                <span className="mt-3 block text-sm font-semibold">kits de aniversário</span>
              </Link>
              <Navegacao grupos={grupos} />
              <div className="flex items-center justify-between gap-3 border-t border-white/30 px-7 py-3 md:mt-auto md:py-4">
                <Link href="/conta" title="Minha conta / trocar senha" className="min-w-0 hover:underline">
                  <span className="block truncate text-sm font-bold">{u.nome}</span>
                  <span className="block text-xs">{u.papel}</span>
                </Link>
                <form action={sair}>
                  <button className="cursor-pointer rounded-full border border-white px-3 py-1 text-sm font-bold hover:bg-white hover:text-foco-escuro">Sair</button>
                </form>
              </div>
            </aside>
            <main className="min-w-0 px-4 py-6 md:px-10 md:py-9">
              <div className="mx-auto max-w-5xl">{children}</div>
            </main>
          </div>
        ) : (
          <main>{children}</main>
        )}
      </body>
    </html>
  );
}
