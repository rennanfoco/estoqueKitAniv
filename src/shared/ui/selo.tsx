const ESTILOS = {
  entregue: ["Entregue", "bg-mata/12 [--marcador:var(--color-mata)]"],
  a_receber: ["A receber", "bg-sol/25 [--marcador:var(--color-sol)]"],
  sem_direito: ["Sem kit (sobra)", "bg-linha/60 [--marcador:var(--color-grafite)]"],
  fora: ["Antes do controle", "bg-linha/60 [--marcador:var(--color-linha)]"],
} as const;

export type Situacao = keyof typeof ESTILOS;

/** Etiqueta de situação do kit de um colaborador. */
export function Selo({ situacao }: { situacao: Situacao }) {
  const [rotulo, classes] = ESTILOS[situacao];
  return <span className={`selo ${classes}`}>{rotulo}</span>;
}
