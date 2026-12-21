export interface RhColaborador {
  idRh: string;
  nome: string;
  nascimento: string; // YYYY-MM-DD
  admissao?: string | null;
  desligamento?: string | null; // YYYY-MM-DD, se desligado
  desligado: boolean;
  unidade?: string | null; // código da unidade (ex.: SAO10, MATRIZ)
  centroCusto?: string | null;
  area?: string | null;
}

/** Qualquer fonte de dados de RH (API, arquivo, mock) implementa isto. */
export interface RhProvider {
  nome: string;
  listarColaboradores(): Promise<RhColaborador[]>;
}
