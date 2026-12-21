import { MAP_PADRAO, extrairLista, mapearLista } from "../mapping";
import type { ConfigRh } from "../config";
import type { RhProvider } from "../types";

/**
 * Provider HTTP genérico para APIs REST que devolvem uma lista JSON, sem mudar código:
 * RH_API_URL, RH_AUTH_HEADER/RH_AUTH_VALUE, RH_RESPONSE_PATH, RH_FIELD_MAP, RH_SITUACOES_DESLIGADO.
 */
export function httpProvider(cfg: ConfigRh): RhProvider {
  const { url, authHeader, authValue } = cfg.http;
  if (!url) throw new Error("RH_API_URL não configurada");
  return {
    nome: "http",
    async listarColaboradores() {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (authValue) headers[authHeader] = authValue;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`API do RH respondeu ${res.status}`);
      const lista = extrairLista(await res.json(), cfg.respostaPath);
      return mapearLista(lista, cfg.fieldMap ?? MAP_PADRAO, { situacoesDesligado: cfg.situacoesDesligado });
    },
  };
}
