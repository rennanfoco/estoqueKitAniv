import { migrate } from "drizzle-orm/libsql/migrator";
import type { Db } from "./index";

/** Aplica as migrations de `drizzle/` (local ou Turso). Idempotente. */
export async function migrarDb(db: Db, pasta = "./drizzle"): Promise<void> {
  await migrate(db, { migrationsFolder: pasta });
}
