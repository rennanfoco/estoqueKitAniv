// Backup consistente do SQLite (API de backup online: seguro com o app rodando).
// Uso: npm run backup   | BACKUP_DIR (padrão ./backups) | BACKUP_KEEP (padrão 30)
import Database from "better-sqlite3";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

import { config } from "@/config/env";
import { caminhoLocal } from "./local";

const origem = caminhoLocal();
const { dir, manter } = config.backup;
mkdirSync(dir, { recursive: true });

const carimbo = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const destino = path.join(dir, `kits-${carimbo}.db`);

async function main() {
const db = new Database(origem, { readonly: true, fileMustExist: true });
await db.backup(destino);
db.close();

const copia = new Database(destino);
copia.pragma("journal_mode = DELETE"); // arquivo único, sem -wal/-shm
const ok = copia.pragma("integrity_check", { simple: true });
copia.close();
if (ok !== "ok") { rmSync(destino); console.error("Backup corrompido, descartado:", ok); process.exit(1); }

const antigos = readdirSync(dir).filter((f) => /^kits-.*\.db$/.test(f)).sort().slice(0, -manter);
for (const f of antigos) rmSync(path.join(dir, f));
console.log(`Backup ok: ${destino} (removidos ${antigos.length} antigos)`);
}
main().catch((e) => { console.error(e); process.exit(1); });


