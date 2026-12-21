import { readFile } from "node:fs/promises";
import { MAP_PADRAO, mapearLista } from "../mapping";
import type { ConfigRh } from "../config";
import type { RhProvider } from "../types";

/** Lê um JSON local (array no formato padrão). Útil para desenvolvimento e testes. */
export function mockProvider(cfg: ConfigRh): RhProvider {
  return {
    nome: "mock",
    async listarColaboradores() {
      const texto = (await readFile(cfg.mock.arquivo, "utf8")).replace(/^\u{FEFF}/u, "");
      return mapearLista(JSON.parse(texto) as unknown[], MAP_PADRAO);
    },
  };
}
