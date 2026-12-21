const BOM = String.fromCharCode(0xfeff);

/** CSV com ";" e BOM (abre direto no Excel pt-BR). Neutraliza fórmulas (=, +, -, @). */
export function toCsv(cabecalho: string[], linhas: (string | number | null)[][]): string {
  const cel = (v: string | number | null) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return BOM + [cabecalho, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
}
