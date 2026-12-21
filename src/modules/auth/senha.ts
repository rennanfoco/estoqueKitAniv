import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashSenha(senha: string): string {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("hex")}$${scryptSync(senha, sal, 64).toString("hex")}`;
}

const FALSO = hashSenha("dummy-para-tempo-constante");

/** Sempre gasta o mesmo tempo, mesmo sem hash (usuário inexistente). */
export function verificarSenha(senha: string, hash: string | null | undefined): boolean {
  const [alg, salHex, hHex] = (hash ?? FALSO).split("$");
  if (alg !== "scrypt") return false;
  const esperado = Buffer.from(hHex, "hex");
  const obtido = scryptSync(senha, Buffer.from(salHex, "hex"), 64);
  return timingSafeEqual(esperado, obtido) && hash != null;
}
