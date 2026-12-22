// API pública (server-side) do módulo de estoque. Actions ficam em ./actions ("use server").
export { registrarRemessa, type NovaRemessa } from "./remessas";
export { baixarKits } from "./kits";
export { ajustarEstoque, type ResultadoAjuste } from "./ajuste";
export { reservarEmLote, type ResultadoLote } from "./lote";
export { cancelarReserva, desfazerEntrega, entregarKit, liberarKitsDoColaborador, liberarPorDesligamento, reservarKit, type OpcoesReserva } from "./atribuicoes";
export { deficitPorUnidade, saldoPorUnidade, type DeficitUnidade, type Saldo, type Semestre } from "./saldo";
export { listarRemessas, listarUnidades, nomesDasUnidades, periodoPlanejado, ultimasMovimentacoes, type Periodo } from "./queries";
