const ESTILOS = {
  sem_kit: ["Sem kit", "bg-foco/10 [--marcador:var(--color-foco)]"],
  reservado: ["Reservado", "bg-sol/25 [--marcador:var(--color-sol)]"],
  entregue: ["Entregue", "bg-mata/12 [--marcador:var(--color-mata)]"],
  desligado: ["Desligado", "bg-linha/60 [--marcador:var(--color-grafite)]"],
} as const;

export type Situacao = keyof typeof ESTILOS;

/** Etiqueta de situação do kit de um colaborador. */
export function Selo({ situacao }: { situacao: Situacao }) {
  const [rotulo, classes] = ESTILOS[situacao];
  return <span className={`selo ${classes}`}>{rotulo}</span>;
}
