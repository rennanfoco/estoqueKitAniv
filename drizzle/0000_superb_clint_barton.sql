CREATE TABLE `atribuicoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`colaborador_id` integer NOT NULL,
	`ano_aniversario` integer NOT NULL,
	`kit_id` integer NOT NULL,
	`status` text NOT NULL,
	`motivo_cancelamento` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`entregue_em` text,
	`entregue_por` text,
	FOREIGN KEY (`colaborador_id`) REFERENCES `colaboradores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`kit_id`) REFERENCES `kits`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `atrib_ativa_uq` ON `atribuicoes` (`colaborador_id`,`ano_aniversario`) WHERE "atribuicoes"."status" != 'cancelado';--> statement-breakpoint
CREATE TABLE `colaboradores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id_rh` text NOT NULL,
	`nome` text NOT NULL,
	`data_nascimento` text NOT NULL,
	`data_admissao` text,
	`status` text DEFAULT 'ativo' NOT NULL,
	`data_desligamento` text,
	`unidade_id` integer,
	`centro_custo` text,
	`area` text,
	`atualizado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`unidade_id`) REFERENCES `unidades`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `colaboradores_id_rh_unique` ON `colaboradores` (`id_rh`);--> statement-breakpoint
CREATE INDEX `colab_unidade_idx` ON `colaboradores` (`unidade_id`);--> statement-breakpoint
CREATE TABLE `kits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`remessa_id` integer NOT NULL,
	`unidade_id` integer NOT NULL,
	`status` text DEFAULT 'em_estoque' NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`remessa_id`) REFERENCES `remessas`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`unidade_id`) REFERENCES `unidades`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `kits_unidade_status_idx` ON `kits` (`unidade_id`,`status`);--> statement-breakpoint
CREATE TABLE `movimentacoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`kit_id` integer,
	`atribuicao_id` integer,
	`usuario` text,
	`detalhe` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`kit_id`) REFERENCES `kits`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`atribuicao_id`) REFERENCES `atribuicoes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `remessas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`semestre` text NOT NULL,
	`data_recebimento` text NOT NULL,
	`valor_unitario_centavos` integer DEFAULT 0 NOT NULL,
	`observacao` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`iniciado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`finalizado_em` text,
	`status` text,
	`criados` integer DEFAULT 0,
	`atualizados` integer DEFAULT 0,
	`desligados` integer DEFAULT 0,
	`erro` text
);
--> statement-breakpoint
CREATE TABLE `unidades` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`codigo` text NOT NULL,
	`nome` text NOT NULL,
	`tipo` text DEFAULT 'loja' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unidades_codigo_unique` ON `unidades` (`codigo`);