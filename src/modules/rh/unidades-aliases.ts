/** Aponta um nome de unidade do RH para o código cadastrado aqui; `centroCusto` fixa o centro de custo (só vale para Matriz). */
export type AliasUnidade = string | { unidade: string; centroCusto: string };

/**
 * Equivalência entre o nome de unidade que o RH (Beehome) envia e o CÓDIGO da unidade cadastrada aqui.
 * Chave: nome vindo do RH (sem diferença de acento/caixa). Nomes iguais ao nome/código da unidade
 * (ex.: "Matriz") casam sozinhos e não precisam constar. Nomes que não casarem aparecem como aviso
 * na tela Sincronização RH.
 *
 * Modelo: pessoas são de LOJA (a unidade é a loja) ou da MATRIZ (a unidade é MATRIZ e o centro de
 * custo vem do departamento do RH). Duo e Seminovos são Matriz, cada um com seu centro de custo.
 */
export const ALIASES_UNIDADES: Record<string, AliasUnidade> = {
  // Matriz
  "Duo Technology": { unidade: "MATRIZ", centroCusto: "Duo" },
  Seminovos: { unidade: "MATRIZ", centroCusto: "Seminovos" },
  // Lojas (o RH usa o nome da cidade)
  Fortaleza: "FOR",
  "Santos Dumont": "SDU",
  Navegantes: "NVT",
  Recife: "REC",
  Natal: "NAT",
  Florianópolis: "FLN",
  Aracaju: "AJU",
  "Rio de Janeiro": "GIG",
  Maceió: "MCZ",
  Curitiba: "CWB",
  Campinas: "VCP",
  "João Pessoa": "JPA",
  "Porto Alegre": "POA",
  Salvador: "SSA",
  Goiânia: "GYN",
  Vitória: "VIX",
  Ribeirão: "RAO",
  Confins: "CNF",
  "Porto Seguro": "BPS",
  "Campo Grande": "CGR",
  Congonhas: "SAO11",
  "Escritório Congonhas": "SAO11",
  Guarulhos: "SAO10",
};
