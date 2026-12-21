import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { kits } from "@/db/schema";
import { registrarMovimentacao } from "./movimentacoes";

/** Baixa (perda/descarte) de um kit que está em estoque. */
export function baixarKit(db: Db, kitId: number, motivo: string, usuario: string): void {
  db.transaction((tx) => {
    const [k] = tx.select().from(kits).where(eq(kits.id, kitId)).all();
    if (!k || k.status !== "em_estoque") throw new Error("Só é possível baixar kit em estoque");
    tx.update(kits).set({ status: "baixado" }).where(eq(kits.id, kitId)).run();
    registrarMovimentacao(tx, { tipo: "baixa", kitId, usuario, detalhe: motivo });
  });
}
