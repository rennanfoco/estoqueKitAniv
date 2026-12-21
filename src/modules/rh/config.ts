import { fieldMapSchema, type FieldMap } from "./mapping";

export type NomeProvider = "mock" | "http" | "beehome";

export interface ConfigRh {
  provider: NomeProvider;
  /** Caminho da lista dentro da resposta (ex.: "data"); vazio = raiz. */
  respostaPath?: string;
  fieldMap?: FieldMap;
  situacoesDesligado?: string[];
  mock: { arquivo: string };
  http: { url?: string; authHeader: string; authValue?: string };
  beehome: { url?: string; usuario?: string; senha?: string; caminhoLista: string; esquemaAuth: string };
}

const vazioParaUndefined = (v?: string) => (v && v.trim() ? v.trim() : undefined);

/** Lê e valida toda a configuração do RH a partir do ambiente (ver .env.example). */
export function lerConfigRh(env: Record<string, string | undefined> = process.env): ConfigRh {
  const provider = (env.RH_PROVIDER ?? "mock") as NomeProvider;
  if (!["mock", "http", "beehome"].includes(provider)) throw new Error(`RH_PROVIDER inválido: ${provider}`);
  return {
    provider,
    respostaPath: vazioParaUndefined(env.RH_RESPONSE_PATH),
    fieldMap: env.RH_FIELD_MAP ? fieldMapSchema.parse(JSON.parse(env.RH_FIELD_MAP)) : undefined,
    situacoesDesligado: vazioParaUndefined(env.RH_SITUACOES_DESLIGADO)?.split(",").map((s) => s.trim()),
    mock: { arquivo: env.RH_MOCK_FILE ?? "./data/rh-mock.json" },
    http: { url: vazioParaUndefined(env.RH_API_URL), authHeader: env.RH_AUTH_HEADER ?? "Authorization", authValue: vazioParaUndefined(env.RH_AUTH_VALUE) },
    beehome: {
      url: vazioParaUndefined(env.BEEHOME_URL)?.replace(/\/+$/, ""),
      usuario: vazioParaUndefined(env.BEEHOME_USER),
      senha: env.BEEHOME_PASSWORD || undefined,
      caminhoLista: env.BEEHOME_LIST_PATH ?? "/directory/list",
      // vazio explícito = token puro no header; ausente = "Bearer"
      esquemaAuth: env.BEEHOME_AUTH_SCHEME ?? "Bearer",
    },
  };
}
