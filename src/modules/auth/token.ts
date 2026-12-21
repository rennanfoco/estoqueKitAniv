import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "@/config/env";
import { DURACAO_S } from "./constantes";


const assinar = (dados: string) => createHmac("sha256", config.authSecret).update(dados).digest("base64url");

export function criarToken(usuarioId: number, agora = Date.now()): string {
  const dados = `${usuarioId}.${Math.floor(agora / 1000) + DURACAO_S}`;
  return `${dados}.${assinar(dados)}`;
}

/** Retorna o id do usuário se a assinatura é válida e não expirou. */
export function lerToken(token: string | undefined, agora = Date.now()): number | null {
  if (!token) return null;
  const [id, exp, sig] = token.split(".");
  if (!id || !exp || !sig) return null;
  const esperado = Buffer.from(assinar(`${id}.${exp}`)), recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  if (Number(exp) * 1000 < agora) return null;
  return Number(id) || null;
}
