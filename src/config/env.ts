/**
 * Único ponto de leitura de variáveis de ambiente "globais" do app.
 * Getters lazy: nada é lido/validado durante o `next build`, só quando usado.
 * (Configuração do RH fica em modules/rh/config.ts.)
 */
export const config = {
  /**
   * Banco: Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN) ou, sem isso, SQLite local em arquivo
   * (DATABASE_URL, padrão ./data/kits.db) para desenvolvimento.
   */
  get db(): { url: string; authToken: string | undefined } {
    const turso = process.env.TURSO_DATABASE_URL;
    if (turso) return { url: turso, authToken: process.env.TURSO_AUTH_TOKEN || undefined };
    if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
      throw new Error("Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN no ambiente da Vercel");
    }
    return { url: `file:${process.env.DATABASE_URL || "./data/kits.db"}`, authToken: undefined };
  },
  /** Segredo de assinatura da sessão. Obrigatório em produção. */
  get authSecret(): string {
    const s = process.env.AUTH_SECRET;
    if (s && s.length >= 16) return s;
    if (process.env.NODE_ENV === "production") throw new Error("Defina AUTH_SECRET (mín. 16 caracteres) no ambiente");
    return "segredo-somente-para-desenvolvimento";
  },
  /** true somente quando o acesso é por HTTPS. */
  get cookieSeguro(): boolean {
    return process.env.AUTH_COOKIE_SECURE === "true";
  },
  /** Token da rota /api/sync (SYNC_TOKEN, ou CRON_SECRET que a Vercel envia no cron). Sem ele a rota recusa tudo. */
  get syncToken(): string | undefined {
    return process.env.SYNC_TOKEN || process.env.CRON_SECRET || undefined;
  },
  get backup(): { dir: string; manter: number } {
    return { dir: process.env.BACKUP_DIR || "./backups", manter: Number(process.env.BACKUP_KEEP ?? 30) };
  },
};
