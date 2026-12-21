import { z } from "zod";

const linha = z.object({
  idRh: z.string().min(1),
  nome: z.string().min(1),
  nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  unidade: z.string().default(""),
  area: z.string().default(""),
});
export type ColaboradorCsv = z.infer<typeof linha>;

/** CSV "idRh;nome;nascimento(AAAA-MM-DD ou DD/MM/AAAA);unidade;area" — aceita ; ou , e cabeçalho opcional. */
export function parseColaboradoresCsv(texto: string): ColaboradorCsv[] {
  const out: ColaboradorCsv[] = [];
  for (const raw of texto.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const sep = raw.includes(";") ? ";" : ",";
    const [idRh, nome, nasc, unidade = "", area = ""] = raw.split(sep).map((s) => s.trim());
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nasc ?? "");
    const nascimento = m ? `${m[3]}-${m[2]}-${m[1]}` : nasc;
    const r = linha.safeParse({ idRh, nome, nascimento, unidade, area });
    if (r.success) out.push(r.data); // linhas inválidas (inclui cabeçalho) são ignoradas
  }
  return out;
}
