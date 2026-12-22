import { describe, expect, it } from "vitest";
import { schema } from "@/db";
import { criarDbDeTeste } from "@/db/teste";

describe("integridade referencial", () => {
  it("recusa kit apontando para remessa/unidade inexistente", async () => {
    const db = await criarDbDeTeste();
    await expect(db.insert(schema.kits).values({ remessaId: 999, unidadeId: 999 })).rejects.toThrow();
  });
});
