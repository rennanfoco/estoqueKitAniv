import { mkdirSync } from "node:fs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { criarDb } from "@/db";

mkdirSync("data", { recursive: true });
migrate(criarDb(), { migrationsFolder: "./drizzle" });
console.log("Migrations aplicadas.");
