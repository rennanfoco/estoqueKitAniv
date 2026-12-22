// Aplica as migrations no banco configurado (Turso se TURSO_DATABASE_URL existir; senão arquivo local).
import { mkdirSync } from "node:fs";
import { criarDb } from "@/db";
import { migrarDb } from "@/db/migrar";

async function main() {
  mkdirSync("data", { recursive: true });
  await migrarDb(criarDb());
  console.log("Migrations aplicadas.");
}
main().catch((e) => { console.error(e); process.exit(1); });
