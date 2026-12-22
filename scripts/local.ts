import { config } from "@/config/env";

/**
 * Caminho do arquivo SQLite local. Backup/restore por arquivo só valem em desenvolvimento;
 * com Turso, use os recursos do próprio Turso (branches/point-in-time) ou `turso db shell ... .dump`.
 */
export function caminhoLocal(): string {
  const { url } = config.db;
  if (!url.startsWith("file:")) {
    console.error("O banco configurado é o Turso: backup/restore por arquivo só funcionam com SQLite local.");
    process.exit(1);
  }
  return url.slice("file:".length);
}
