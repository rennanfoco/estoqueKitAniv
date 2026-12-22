import { defineConfig } from "drizzle-kit";

// Só para gerar migrations (npx drizzle-kit generate). Elas são APLICADAS por `npm run db:migrate`,
// que usa o mesmo banco do app (Turso ou arquivo local).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
