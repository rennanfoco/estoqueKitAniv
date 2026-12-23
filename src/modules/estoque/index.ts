// API pública (server-side) do módulo de estoque. Actions ficam em ./actions ("use server").
export { registrarRemessa, type NovaRemessa } from "./remessas";
export { baixarKits } from "./kits";
export { ajustarEstoque, type ResultadoAjuste } from "./ajuste";
export * from "./previsao";
export { listarRemessas, listarUnidades, nomesDasUnidades, ultimasMovimentacoes } from "./queries";
export { doarKits } from "./doacao";
