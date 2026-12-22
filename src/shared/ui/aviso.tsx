import type { ReactNode } from "react";

/** Mensagem de retorno de uma ação (sucesso ou erro). */
export function Aviso({ tipo = "ok", children }: { tipo?: "ok" | "erro"; children: ReactNode }) {
  return (
    <p
      role={tipo === "erro" ? "alert" : "status"}
      className={`painel border-l-8 px-4 py-3 text-sm font-medium ${tipo === "ok" ? "border-l-mata" : "border-l-foco"}`}
    >
      {children}
    </p>
  );
}
