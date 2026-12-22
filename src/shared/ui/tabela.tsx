import { Children, type ReactNode } from "react";

/** Tabela padrão do app. `children` são as <tr> do corpo; sem linhas mostra `vazio`. */
export function Tabela({ cabecalho, vazio, children }: { cabecalho: string[]; vazio?: string; children?: ReactNode }) {
  const semLinhas = Children.count(children) === 0;
  return (
    <div className="painel overflow-x-auto">
      <table className="tabela">
        <thead>
          <tr>{cabecalho.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {children}
          {semLinhas && vazio && (
            <tr>
              <td colSpan={cabecalho.length} className="py-8 text-center">{vazio}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Célula inicial (em destaque) para as linhas de <Tabela>. */
export const Celula1 = ({ children }: { children?: ReactNode }) => <td className="font-bold">{children}</td>;
