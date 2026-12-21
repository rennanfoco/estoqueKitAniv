import type { ReactNode } from "react";

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

export const Titulo = ({ children }: { children: ReactNode }) => <h1 className="text-2xl font-bold">{children}</h1>;
