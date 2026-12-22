// Conta de kits por semestre. Não há reserva nem baixa manual de entrega: o kit é considerado entregue
// no dia do aniversário, e tudo é calculado na hora a partir das remessas e dos colaboradores.
import { ne, sql } from "drizzle-orm";
import type { Db, Tx } from "@/db";
import { colaboradores, kits, remessas, unidades } from "@/db/schema";
import { hojeIso } from "@/shared/format";

export type Semestre = 1 | 2;

export interface Periodo {
  ano: number;
  semestre: Semestre;
}

export const rotulo = (p: Periodo): string => `${p.ano}-S${p.semestre}`;
export const indiceDe = (p: Periodo): number => p.ano * 2 + p.semestre - 1;
export const doIndice = (i: number): Periodo => ({ ano: Math.floor(i / 2), semestre: ((i % 2) + 1) as Semestre });

/** "2027-S1" -> período; null se o texto não seguir o padrão. */
export function lerPeriodo(texto: string | undefined): Periodo | null {
  const m = /^(\d{4})-S([12])$/.exec(texto ?? "");
  return m ? { ano: Number(m[1]), semestre: Number(m[2]) as Semestre } : null;
}

export const periodoDaData = (iso: string): Periodo => ({
  ano: Number(iso.slice(0, 4)),
  semestre: Number(iso.slice(5, 7)) <= 6 ? 1 : 2,
});

/** Data do aniversário em `ano`; quem nasceu em 29/02 comemora em 28/02 nos anos comuns. */
export function aniversarioEm(nascimento: string, ano: number): string {
  const mesDia = nascimento.slice(5, 10);
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return `${ano}-${mesDia === "02-29" && !bissexto ? "02-28" : mesDia}`;
}

type Colaborador = typeof colaboradores.$inferSelect;

/** Tem kit quem já estava admitido e ainda não tinha sido desligado no dia do aniversário. */
export function temDireito(c: Pick<Colaborador, "status" | "dataAdmissao" | "dataDesligamento">, data: string): boolean {
  if (c.dataAdmissao && c.dataAdmissao.slice(0, 10) > data) return false;
  if (c.status !== "desligado") return true;
  return !!c.dataDesligamento && c.dataDesligamento.slice(0, 10) >= data;
}

export interface Base {
  hoje: string;
  unidades: (typeof unidades.$inferSelect)[];
  colaboradores: Colaborador[];
  remessas: (typeof remessas.$inferSelect)[];
  /** Kits não baixados, agrupados por remessa e unidade. */
  kits: { remessaId: number; unidadeId: number; quantidade: number }[];
  /** Índice do primeiro semestre controlado (o da remessa mais antiga). */
  inicio: number;
  /** Semestre que as telas mostram por padrão: o atual, ou o primeiro controlado se ainda não começou. */
  foco: number;
}

export async function carregarBase(db: Db | Tx, hoje = hojeIso()): Promise<Base> {
  const listaUnidades = await db.select().from(unidades);
  const listaColaboradores = await db.select().from(colaboradores);
  const listaRemessas = await db.select().from(remessas);
  const listaKits = await db
    .select({ remessaId: kits.remessaId, unidadeId: kits.unidadeId, quantidade: sql<number>`count(*)`.mapWith(Number) })
    .from(kits)
    .where(ne(kits.status, "baixado"))
    .groupBy(kits.remessaId, kits.unidadeId);
  const indices = listaRemessas.map((r) => lerPeriodo(r.semestre)).filter((p) => p !== null).map(indiceDe);
  const atual = indiceDe(periodoDaData(hoje));
  const inicio = indices.length ? Math.min(...indices) : atual;
  return {
    hoje, unidades: listaUnidades, colaboradores: listaColaboradores, remessas: listaRemessas, kits: listaKits,
    inicio, foco: Math.max(atual, inicio),
  };
}

/** Semestre ao qual a remessa pertence; rótulo fora do padrão conta desde o início. */
export function indiceDaRemessa(base: Base, semestre: string): number {
  const p = lerPeriodo(semestre);
  return p ? indiceDe(p) : base.inicio;
}

export interface Aniversariante {
  colaborador: Colaborador;
  data: string;
  /** O aniversário já chegou, então o kit já saiu do estoque. */
  entregue: boolean;
}

/** Quem tem direito a kit no semestre, em ordem de data. */
export function aniversariantesDoPeriodo(base: Base, indice: number): Aniversariante[] {
  const { ano, semestre } = doIndice(indice);
  return base.colaboradores
    .flatMap((c) => {
      const data = aniversarioEm(c.dataNascimento, ano);
      if (periodoDaData(data).semestre !== semestre || !temDireito(c, data)) return [];
      return [{ colaborador: c, data, entregue: data <= base.hoje }];
    })
    .sort((a, b) => a.data.localeCompare(b.data) || a.colaborador.nome.localeCompare(b.colaborador.nome));
}

/** Quantidade por unidade (null = sem unidade) e por semestre. */
type Contagem = Map<number | null, Map<number, number>>;

function somar(m: Contagem, unidade: number | null, indice: number, n: number) {
  const porPeriodo = m.get(unidade) ?? new Map<number, number>();
  porPeriodo.set(indice, (porPeriodo.get(indice) ?? 0) + n);
  m.set(unidade, porPeriodo);
}

function kitsRecebidos(base: Base): Contagem {
  const periodoDaRemessa = new Map(base.remessas.map((r) => [r.id, indiceDaRemessa(base, r.semestre)]));
  const m: Contagem = new Map();
  for (const k of base.kits) somar(m, k.unidadeId, periodoDaRemessa.get(k.remessaId)!, k.quantidade);
  return m;
}

export interface LinhaPrevisao {
  unidadeId: number | null;
  unidade: string;
  /** Kits disponíveis para o semestre: remessas dele mais a sobra dos anteriores. */
  temos: number;
  /** Kits novos (remessas) deste semestre. */
  recebidos: number;
  aniversariantes: number;
  entregues: number;
  /** Positivo = sobra; negativo = falta comprar. */
  saldo: number;
}

/**
 * Sobra ou falta de cada unidade no semestre. A sobra de um semestre abate a compra do seguinte;
 * a falta não passa adiante, e uma unidade não cobre a falta de outra.
 */
export function previsaoPorUnidade(base: Base, indice: number): LinhaPrevisao[] {
  const recebidos = kitsRecebidos(base);
  const gastos: Contagem = new Map();
  const entregues: Contagem = new Map();
  for (let i = base.inicio; i <= indice; i++) {
    for (const a of aniversariantesDoPeriodo(base, i)) {
      somar(gastos, a.colaborador.unidadeId, i, 1);
      if (a.entregue) somar(entregues, a.colaborador.unidadeId, i, 1);
    }
  }

  const linha = (unidadeId: number | null, unidade: string): LinhaPrevisao => {
    let temos = 0;
    for (let i = base.inicio; i <= indice; i++) {
      temos += recebidos.get(unidadeId)?.get(i) ?? 0;
      if (i < indice) temos = Math.max(0, temos - (gastos.get(unidadeId)?.get(i) ?? 0));
    }
    const aniversariantes = gastos.get(unidadeId)?.get(indice) ?? 0;
    return {
      unidadeId, unidade, temos, aniversariantes,
      recebidos: recebidos.get(unidadeId)?.get(indice) ?? 0,
      entregues: entregues.get(unidadeId)?.get(indice) ?? 0,
      saldo: temos - aniversariantes,
    };
  };

  const linhas = base.unidades.map((u) => linha(u.id, u.nome)).sort((a, b) => a.unidade.localeCompare(b.unidade));
  const semUnidade = linha(null, "Sem unidade");
  return semUnidade.aniversariantes ? [...linhas, semUnidade] : linhas;
}

export interface EstoqueHoje {
  /** Kits fisicamente na unidade: recebidos, menos os de quem já fez aniversário. */
  quantidade: number;
  /** Aniversariantes do semestre atual que passaram quando já não havia kit. */
  descoberto: number;
}

export function estoqueHoje(base: Base): Map<number, EstoqueHoje> {
  const recebidos = kitsRecebidos(base);
  const atual = indiceDe(periodoDaData(base.hoje));
  const entregues: Contagem = new Map();
  for (let i = base.inicio; i <= atual; i++) {
    for (const a of aniversariantesDoPeriodo(base, i)) if (a.entregue) somar(entregues, a.colaborador.unidadeId, i, 1);
  }
  return new Map(base.unidades.map((u) => {
    let quantidade = 0;
    let descoberto = 0;
    for (let i = base.inicio; i <= atual; i++) {
      quantidade += recebidos.get(u.id)?.get(i) ?? 0;
      const saiu = entregues.get(u.id)?.get(i) ?? 0;
      if (i === atual) descoberto = Math.max(0, saiu - quantidade);
      quantidade = Math.max(0, quantidade - saiu);
    }
    // remessas já recebidas para semestres que ainda não começaram
    for (const [i, n] of recebidos.get(u.id) ?? []) if (i > Math.max(atual, base.inicio - 1)) quantidade += n;
    return [u.id, { quantidade, descoberto }];
  }));
}
