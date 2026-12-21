import { lerConfigRh, type ConfigRh } from "../config";
import type { RhProvider } from "../types";
import { beehomeProvider } from "./beehome";
import { httpProvider } from "./http";
import { mockProvider } from "./mock";

/** Cria o provider escolhido por RH_PROVIDER (mock | http | beehome). */
export function criarProvider(cfg: ConfigRh = lerConfigRh()): RhProvider {
  switch (cfg.provider) {
    case "http": return httpProvider(cfg);
    case "beehome": return beehomeProvider(cfg);
    case "mock": return mockProvider(cfg);
  }
}

export { beehomeProvider, httpProvider, mockProvider };
