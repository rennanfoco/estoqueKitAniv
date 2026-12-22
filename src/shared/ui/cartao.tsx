import type { ReactNode } from "react";

const TONS = {
  grafite: "bg-grafite",
  sol: "bg-sol",
  mata: "bg-mata",
  foco: "bg-foco",
} as const;

export type Tom = keyof typeof TONS;

/** Cartão de número: o ponto colorido segue a legenda das barras de composição. */
export function Cartao({ titulo, valor, tom = "grafite" }: { titulo: string; valor: ReactNode; tom?: Tom }) {
  return (
    <div className="painel p-4">
      <div className="rotulo flex items-center gap-2">
        <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${TONS[tom]}`} />
        {titulo}
      </div>
      <div className="mt-2 text-4xl font-extrabold leading-none tabular-nums text-grafite">{valor}</div>
    </div>
  );
}
