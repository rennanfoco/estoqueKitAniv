export const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"] as const;

export const brl = (centavos: number): string => `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;

/** Fuso do negócio. O servidor (ex.: Vercel) roda em UTC; "hoje"/"mês atual" precisam ser os de São Paulo. */
export const FUSO = "America/Sao_Paulo";

const fmtData = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const fmtDataHora = new Intl.DateTimeFormat("sv-SE", {
  timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** Data de hoje (AAAA-MM-DD) em São Paulo. */
export const hojeIso = (agora = new Date()): string => fmtData.format(agora);

/** Ano, mês (1-12) e dia de hoje em São Paulo. */
export function hojeSp(agora = new Date()): { ano: number; mes: number; dia: number } {
  const [ano, mes, dia] = hojeIso(agora).split("-").map(Number);
  return { ano, mes, dia };
}

/** "2026-12-18T13:30:00.000Z" -> "2026-12-18 10:30" (horário de São Paulo) */
export const dataHora = (iso: string): string => fmtDataHora.format(new Date(iso));
