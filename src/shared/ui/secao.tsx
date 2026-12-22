import type { ReactNode } from "react";

export function Secao({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-xl font-bold text-foco-escuro">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Cabeçalho da página no padrão do manual: traço curto, título em caixa baixa e vermelho. */
export function Titulo({ children, sobre }: { children: ReactNode; sobre?: string }) {
  return (
    <header className="traco">
      <h1 className="text-3xl font-extrabold leading-tight text-foco md:text-4xl">{children}</h1>
      {sobre && <p className="mt-1 text-sm font-medium">{sobre}</p>}
    </header>
  );
}
