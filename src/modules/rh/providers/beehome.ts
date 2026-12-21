import { extrairLista, mapearLista, pegar, type FieldMap } from "../mapping";
import type { ConfigRh } from "../config";
import type { RhProvider } from "../types";

/** Campos de /directory/list do Beehome (aniversário só com dia e mês). */
export const MAP_BEEHOME: FieldMap = {
  idRh: "externalCode",
  nome: "fullName",
  aniversario: "birthdayString",
  admissao: "admissionDate",
  situacao: "status",
  unidade: "companyDepartment",
  area: "department",
  centroCusto: "department", // só vale para Matriz (ver resolver-unidade.ts)
};

/** Onde o token pode vir no corpo do login (a doc diz "response.data.token", ambíguo). */
const CAMINHOS_TOKEN = ["data.token", "token", "data.accessToken", "accessToken", "access_token", "data.access_token"];

const SITUACOES_DESLIGADO_PADRAO = ["inativo", "desligado", "demitido"];

/**
 * Beehome: login (POST /userdata/login -> data.token) e uma chamada a BEEHOME_LIST_PATH
 * (padrão /directory/list). Paginação ainda não suportada (formato não confirmado).
 */
export function beehomeProvider(cfg: ConfigRh): RhProvider {
  const { url, usuario, senha, caminhoLista, esquemaAuth } = cfg.beehome;
  if (!url || !usuario || !senha) throw new Error("Configure BEEHOME_URL, BEEHOME_USER e BEEHOME_PASSWORD");

  async function obterToken(): Promise<string> {
    const res = await fetch(`${url}/userdata/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username: usuario, password: senha }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Login no Beehome falhou (${res.status})`);
    const corpo: unknown = await res.json().catch(() => null);
    const token = CAMINHOS_TOKEN.map((c) => pegar(corpo, c)).find((t): t is string => typeof t === "string" && t.length > 0);
    if (token) return token;
    // Só nomes de campos (nunca valores): a resposta pode conter dados pessoais ou o próprio token.
    const campos = (o: unknown) => (o && typeof o === "object" ? Object.keys(o).join(", ") || "(vazio)" : typeof o);
    throw new Error(
      `Login no Beehome (${res.status}) não devolveu o token. Campos recebidos: ${campos(corpo)}` +
        `; dentro de data: ${campos(pegar(corpo, "data"))}`,
    );
  }

  return {
    nome: "beehome",
    async listarColaboradores() {
      const token = await obterToken();
      const res = await fetch(`${url}${caminhoLista}`, {
        headers: { Accept: "application/json", Authorization: esquemaAuth ? `${esquemaAuth} ${token}` : token },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`Beehome ${caminhoLista} respondeu ${res.status}`);
      const lista = extrairLista(await res.json(), cfg.respostaPath);
      return mapearLista(lista, cfg.fieldMap ?? MAP_BEEHOME, {
        situacoesDesligado: cfg.situacoesDesligado ?? SITUACOES_DESLIGADO_PADRAO,
      });
    },
  };
}
