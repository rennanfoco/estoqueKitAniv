export const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"] as const;

export const brl = (centavos: number): string => `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;

export const hojeIso = (): string => new Date().toISOString().slice(0, 10);

/** "2026-12-18T10:30:00.000Z" -> "2026-12-18 10:30" */
export const dataHora = (iso: string): string => iso.slice(0, 16).replace("T", " ");
