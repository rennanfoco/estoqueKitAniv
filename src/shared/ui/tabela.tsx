import { Children, type ReactNode } from "react";

/** Tabela padrão do app. `children` são as <tr> do corpo; sem linhas mostra `vazio`. */
export function Tabela({ cabecalho, vazio, children }: { cabecalho: string[]; vazio?: string; children?: ReactNode }) {
  const semLinhas = Children.count(children) === 0;
  return (
    <table className="w-full rounded-lg border bg-white text-sm">
      <thead className="bg-gray-100 text-left">
        <tr>{cabecalho.map((c, i) => <th key={i} className={i === 0 ? "p-2" : undefined}>{c}</th>)}</tr>
      </thead>
      <tbody>
        {children}
        {semLinhas && vazio && <tr><td colSpan={cabecalho.length} className="p-4 text-gray-500">{vazio}</td></tr>}
      </tbody>
    </table>
  );
}

/** Célula inicial (com padding) para as linhas de <Tabela>. */
export const Celula1 = ({ children }: { children?: ReactNode }) => <td className="p-2">{children}</td>;
