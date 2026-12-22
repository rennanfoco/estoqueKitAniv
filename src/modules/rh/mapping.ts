import { hojeIso } from "@/shared/format";
import { z } from "zod";
import type { RhColaborador } from "./types";

/** Mapeia nossos campos para caminhos (a.b.c) no JSON do sistema de RH. */
export const fieldMapSchema = z.object({
  idRh: z.string(), nome: z.string(), nascimento: z.string().optional(),
  /** Campo só com dia e mês (ex.: "18/nov."), usado quando a API não informa o ano de nascimento. */
  aniversario: z.string().optional(),
  admissao: z.string().optional(), desligamento: z.string().optional(),
  situacao: z.string().optional(), unidade: z.string().optional(),
  centroCusto: z.string().optional(), area: z.string().optional(),
});
export type FieldMap = z.infer<typeof fieldMapSchema>;

export const MAP_PADRAO: FieldMap = {
  idRh: "idRh", nome: "nome", nascimento: "nascimento", admissao: "admissao",
  desligamento: "desligamento", situacao: "situacao", unidade: "unidade",
  centroCusto: "centroCusto", area: "area",
};

export function pegar(obj: unknown, caminho?: string): unknown {
  if (!caminho) return undefined;
  return caminho.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | null | undefined)?.[k], obj);
}

/** Aceita ISO (com ou sem hora) e DD/MM/AAAA; retorna AAAA-MM-DD ou null. */
export function normalizarData(v: unknown): string | null {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  // timestamp em milissegundos (ex.: 1700000000000)
  if (/^\d{11,14}$/.test(s)) return new Date(Number(s)).toISOString().slice(0, 10);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return iso ? iso[1] : null;
}

/** Ano usado quando só dia e mês do aniversário são conhecidos. O sistema só olha mês e dia. */
export const ANO_DESCONHECIDO = "0000";

const MESES_ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "18/nov." | "18/11" | "18 de novembro" -> "0000-11-18"; null se não reconhecer. */
export function aniversarioSemAno(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const m = /^(\d{1,2})\s*(?:\/|de)\s*([a-z]{3,}|\d{1,2})\.?$/.exec(s);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = /^\d+$/.test(m[2]) ? Number(m[2]) : MESES_ABREV.indexOf(m[2].slice(0, 3)) + 1;
  if (!(dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12)) return null;
  return `${ANO_DESCONHECIDO}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function mapearColaborador(
  raw: unknown,
  map: FieldMap = MAP_PADRAO,
  opts: { situacoesDesligado?: string[]; hoje?: string } = {},
): RhColaborador | null {
  const idRh = pegar(raw, map.idRh);
  const nome = pegar(raw, map.nome);
  const nascimento = normalizarData(pegar(raw, map.nascimento)) ?? aniversarioSemAno(pegar(raw, map.aniversario));
  if (idRh == null || !nome || !nascimento) return null;
  const desligamento = normalizarData(pegar(raw, map.desligamento));
  const hoje = opts.hoje ?? hojeIso();
  const sit = String(pegar(raw, map.situacao) ?? "").trim().toLowerCase();
  const lista = (opts.situacoesDesligado ?? ["desligado", "demitido", "inativo", "rescindido"]).map((s) => s.toLowerCase());
  const desligado = (desligamento != null && desligamento <= hoje) || (sit !== "" && lista.includes(sit));
  const t = (v: unknown) => (v == null || v === "" ? null : String(v));
  return {
    idRh: String(idRh), nome: String(nome), nascimento, admissao: normalizarData(pegar(raw, map.admissao)),
    desligamento: desligado ? (desligamento ?? hoje) : null, desligado,
    unidade: t(pegar(raw, map.unidade)), centroCusto: t(pegar(raw, map.centroCusto)), area: t(pegar(raw, map.area)),
  };
}

/**
 * Mapeia a lista inteira e falha com mensagem útil se nada for aproveitado (ex.: campo de nascimento
 * com nome diferente). Só lista nomes de campos, nunca valores — a resposta tem dados pessoais.
 */
export function mapearLista(
  lista: unknown[],
  map: FieldMap,
  opts: { situacoesDesligado?: string[] } = {},
): RhColaborador[] {
  const ok = lista.map((r) => mapearColaborador(r, map, opts)).filter((c): c is RhColaborador => c !== null);
  if (lista.length > 0 && ok.length === 0) {
    const campos = Object.keys((lista[0] ?? {}) as object).join(", ");
    throw new Error(
      `Nenhum dos ${lista.length} registros pôde ser mapeado (id, nome e nascimento são obrigatórios). ` +
        `Campos recebidos: ${campos}. Ajuste RH_FIELD_MAP.`,
    );
  }
  return ok;
}

/** Extrai a lista de uma resposta JSON, seguindo `caminho` (ex.: "data.items"; vazio = raiz). */
export function extrairLista(json: unknown, caminho?: string): unknown[] {
  const lista = caminho ? pegar(json, caminho) : json;
  if (Array.isArray(lista)) return lista;
  const topo = json && typeof json === "object" ? Object.keys(json).join(", ") : typeof json;
  throw new Error(`Resposta do RH não é uma lista. Campos de topo: ${topo}. Defina RH_RESPONSE_PATH.`);
}
