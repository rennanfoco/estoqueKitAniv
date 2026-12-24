import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const agora = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/** Matriz (por centro de custo), lojas (ex.: SAO10, REC20) etc. Os kits ficam fisicamente em cada unidade. */
export const unidades = sqliteTable("unidades", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  codigo: text("codigo").notNull().unique(),
  nome: text("nome").notNull(),
  tipo: text("tipo", { enum: ["matriz", "loja", "outro"] }).notNull().default("loja"),
});

export const colaboradores = sqliteTable(
  "colaboradores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    idRh: text("id_rh").notNull().unique(),
    nome: text("nome").notNull(),
    dataNascimento: text("data_nascimento").notNull(), // YYYY-MM-DD
    dataAdmissao: text("data_admissao"),
    status: text("status", { enum: ["ativo", "desligado"] }).notNull().default("ativo"),
    dataDesligamento: text("data_desligamento"),
    unidadeId: integer("unidade_id").references(() => unidades.id),
    centroCusto: text("centro_custo"),
    area: text("area"),
    atualizadoEm: text("atualizado_em").notNull().default(agora),
  },
  (t) => [index("colab_unidade_idx").on(t.unidadeId)],
);

export const remessas = sqliteTable("remessas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  semestre: text("semestre").notNull(), // ex.: 2026-S1
  dataRecebimento: text("data_recebimento").notNull(),
  valorUnitarioCentavos: integer("valor_unitario_centavos").notNull().default(0),
  observacao: text("observacao"),
  criadoEm: text("criado_em").notNull().default(agora),
});

export const kits = sqliteTable(
  "kits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    remessaId: integer("remessa_id").notNull().references(() => remessas.id),
    unidadeId: integer("unidade_id").notNull().references(() => unidades.id),
    status: text("status", { enum: ["em_estoque", "reservado", "entregue", "baixado"] })
      .notNull()
      .default("em_estoque"),
    criadoEm: text("criado_em").notNull().default(agora),
  },
  (t) => [index("kits_unidade_status_idx").on(t.unidadeId, t.status)],
);

/** Sem uso desde que a entrega passou a ser automática; mantida para não apagar o histórico. */
export const atribuicoes = sqliteTable(
  "atribuicoes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    colaboradorId: integer("colaborador_id").notNull().references(() => colaboradores.id),
    anoAniversario: integer("ano_aniversario").notNull(),
    kitId: integer("kit_id").notNull().references(() => kits.id),
    status: text("status", { enum: ["reservado", "entregue", "cancelado"] }).notNull(),
    motivoCancelamento: text("motivo_cancelamento"),
    criadoEm: text("criado_em").notNull().default(agora),
    entregueEm: text("entregue_em"),
    entreguePor: text("entregue_por"),
  },
  (t) => [
    // um colaborador tem no máximo um kit ativo por ano
    uniqueIndex("atrib_ativa_uq")
      .on(t.colaboradorId, t.anoAniversario)
      .where(sql`${t.status} != 'cancelado'`),
  ],
);

/** Log imutável de tudo que afeta o estoque. */
export const movimentacoes = sqliteTable("movimentacoes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tipo: text("tipo", {
    enum: ["entrada", "reserva", "liberacao", "entrega", "baixa", "transferencia", "cancelamento", "estorno"],
  }).notNull(),
  kitId: integer("kit_id").references(() => kits.id),
  atribuicaoId: integer("atribuicao_id").references(() => atribuicoes.id),
  usuario: text("usuario"),
  detalhe: text("detalhe"),
  criadoEm: text("criado_em").notNull().default(agora),
});

export const syncLogs = sqliteTable("sync_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  iniciadoEm: text("iniciado_em").notNull().default(agora),
  finalizadoEm: text("finalizado_em"),
  status: text("status", { enum: ["ok", "erro"] }),
  criados: integer("criados").default(0),
  /** Total de ativos no site ao fim da sincronização (a coluna do banco mantém o nome antigo). */
  ativos: integer("atualizados").default(0),
  desligados: integer("desligados").default(0),
  erro: text("erro"),
});

export const usuarios = sqliteTable("usuarios", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  senhaHash: text("senha_hash").notNull(),
  papel: text("papel", { enum: ["admin", "operador"] }).notNull().default("operador"),
  ativo: integer("ativo", { mode: "boolean" }).notNull().default(true),
  criadoEm: text("criado_em").notNull().default(agora),
});

/** Contadores do limite de tentativas de login (chave = "email:<x>" ou "ip:<x>"). Ver modules/auth/limite-tentativas.ts. */
export const tentativasLogin = sqliteTable("tentativas_login", {
  chave: text("chave").primaryKey(),
  falhas: integer("falhas").notNull().default(0),
  janelaInicio: text("janela_inicio").notNull(),
  bloqueadoAte: text("bloqueado_ate"),
});
