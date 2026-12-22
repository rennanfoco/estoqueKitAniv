// Restaura um backup. PARE o app antes. Uso: npm run restore -- backups/kits-AAAA-MM-DD-hh-mm-ss.db
import Database from "better-sqlite3";
import { caminhoLocal } from "./local";
import { copyFileSync, existsSync, rmSync } from "node:fs";

const arquivo = process.argv[2];
const alvo = caminhoLocal();
if (!arquivo || !existsSync(arquivo)) { console.error("Informe um arquivo de backup existente."); process.exit(1); }

const t = new Database(arquivo, { readonly: true });
const ok = t.pragma("integrity_check", { simple: true });
t.close();
if (ok !== "ok") { console.error("Backup inválido:", ok); process.exit(1); }

if (existsSync(alvo)) copyFileSync(alvo, `${alvo}.antes-restore`);
for (const ext of ["-wal", "-shm"]) rmSync(alvo + ext, { force: true });
copyFileSync(arquivo, alvo);
console.log(`Restaurado ${arquivo} -> ${alvo}`, existsSync(`${alvo}.antes-restore`) ? `(banco anterior em ${alvo}.antes-restore)` : "");

