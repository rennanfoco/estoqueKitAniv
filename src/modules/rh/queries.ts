import { desc } from "drizzle-orm";
import type { Db } from "@/db";
import { syncLogs } from "@/db/schema";

export const ultimasSincronizacoes = (db: Db, limite = 20) =>
  db.select().from(syncLogs).orderBy(desc(syncLogs.id)).limit(limite).all();
