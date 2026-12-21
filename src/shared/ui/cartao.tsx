import type { ReactNode } from "react";

export function Cartao({ titulo, valor }: { titulo: string; valor: ReactNode }) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="text-sm text-gray-500">{titulo}</div>
      <div className="text-3xl font-bold">{valor}</div>
    </div>
  );
}
