import { mkdirSync } from "node:fs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { criarDb, schema } from "@/db";
import { registrarRemessa } from "@/modules/estoque";

// Quantidades da planilha "Rateio KITS ANIVERSARIANTES" (aba Planilha4) — total 460.
const DADOS: [codigo: string, nome: string, tipo: "matriz" | "loja" | "outro", qtd: number][] = [
  // Matriz = Matriz (86) + Seminovos (5) + Duo (20): são todos Matriz, um único estoque, com centros de custo.
  ["MATRIZ", "Matriz", "matriz", 111], ["CONGONHAS", "Escritório Congonhas", "outro", 5],
  ["AJU", "Loja AJU", "loja", 13], ["BPS", "Loja BPS", "loja", 11], ["CNF", "Loja CNF", "loja", 11],
  ["CWB", "Loja CWB", "loja", 9], ["FLN", "Loja FLN", "loja", 22], ["FOR", "Loja FOR", "loja", 20],
  ["GIG", "Loja GIG", "loja", 23], ["GYN", "Loja GYN", "loja", 11], ["JPA", "Loja JPA", "loja", 15],
  ["MCZ", "Loja MCZ", "loja", 20], ["NAT", "Loja NAT", "loja", 17], ["NVT", "Loja NVT", "loja", 8],
  ["POA", "Loja POA", "loja", 18], ["RAO", "Loja RAO", "loja", 5], ["REC", "Loja REC", "loja", 32],
  ["SAO10", "Loja SAO10", "loja", 28], ["SAO11", "Loja SAO11", "loja", 25], ["SDU", "Loja SDU", "loja", 20],
  ["SSA", "Loja SSA", "loja", 16], ["VCP", "Loja VCP", "loja", 6], ["VIX", "Loja VIX", "loja", 14],
  ["CGR", "Loja CGR", "loja", 0], // sem kits na remessa atual
];

mkdirSync("data", { recursive: true });
const db = criarDb();
migrate(db, { migrationsFolder: "./drizzle" });

if (db.select().from(schema.remessas).all().length) {
  console.log("Banco já populado; nada a fazer.");
  process.exit(0);
}
const semestre = process.argv[2] ?? "2027-S1";
const itens = DADOS.map(([codigo, nome, tipo, quantidade]) => {
  const [u] = db.insert(schema.unidades).values({ codigo, nome, tipo }).returning().all();
  return { unidadeId: u.id, quantidade };
});
registrarRemessa(db, {
  semestre, dataRecebimento: new Date().toISOString().slice(0, 10),
  valorUnitarioCentavos: 4890, observacao: "Importado da planilha de rateio", itens, usuario: "seed",
});
console.log(`Remessa ${semestre}: ${itens.reduce((n, i) => n + i.quantidade, 0)} kits em ${itens.length} unidades.`);
