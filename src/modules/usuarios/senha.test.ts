import { describe, expect, it } from "vitest";
import { schema } from "@/db";
import { criarDbDeTeste, primeiro } from "@/db/teste";
import { hashSenha, verificarSenha } from "@/modules/auth/senha";
import { redefinirSenha, trocarSenha } from "./service";

describe("senha", () => {
  it("troca exige a senha atual; redefinição pelo admin não", async () => {
    const db = await criarDbDeTeste();
    const u = await primeiro(db.insert(schema.usuarios).values({ email: "a@b.test", nome: "A", senhaHash: hashSenha("senha-antiga") }).returning());
    const hash = async () => (await db.select().from(schema.usuarios))[0].senhaHash;

    expect(await trocarSenha(db, u.id, "errada", "senha-nova-1")).toBe("atual");
    expect(await trocarSenha(db, u.id, "senha-antiga", "curta")).toBe("curta");
    expect(await trocarSenha(db, u.id, "senha-antiga", "senha-nova-1")).toBe("ok");
    expect(verificarSenha("senha-nova-1", await hash())).toBe(true);

    expect(await redefinirSenha(db, u.id, "curta")).toBe(false);
    expect(await redefinirSenha(db, u.id, "senha-nova-2")).toBe(true);
    expect(verificarSenha("senha-nova-2", await hash())).toBe(true);
  });
});
