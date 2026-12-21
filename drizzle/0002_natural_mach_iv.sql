CREATE TABLE `tentativas_login` (
	`chave` text PRIMARY KEY NOT NULL,
	`falhas` integer DEFAULT 0 NOT NULL,
	`janela_inicio` text NOT NULL,
	`bloqueado_ate` text
);
