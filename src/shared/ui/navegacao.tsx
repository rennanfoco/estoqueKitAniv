"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ItemNav {
  href: string;
  rotulo: string;
}

/** Links da navegação, com a página atual marcada. No celular vira uma faixa rolável. */
export function Navegacao({ grupos }: { grupos: { titulo: string; itens: ItemNav[] }[] }) {
  const atual = usePathname();
  const ativo = (href: string) => (href === "/" ? atual === "/" : atual.startsWith(href));
  return (
    <nav aria-label="Principal" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:gap-5 md:overflow-visible md:pb-0">
      {grupos.map((g) => (
        <div key={g.titulo} className="flex gap-1 md:flex-col md:gap-0.5">
          <p className="hidden px-4 pb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white md:block">{g.titulo}</p>
          {g.itens.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={ativo(i.href) ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-bold transition ${
                ativo(i.href) ? "bg-white text-foco-escuro shadow-sm" : "text-white hover:bg-foco-escuro"
              }`}
            >
              {i.rotulo}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
