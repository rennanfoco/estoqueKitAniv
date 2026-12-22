import { eq, lt } from "drizzle-orm";
import type { Db } from "@/db";
import { tentativasLogin } from "@/db/schema";

/**
 * Limite de tentativas de login. Guardado no banco (e não em memória) para valer também em
 * ambientes serverless, onde cada requisição pode cair em uma instância diferente.
 *
 * Duas chaves por tentativa: o e-mail digitado (protege a conta) e o IP (protege contra varredura).
 * Trade-off conhecido: quem digita o e-mail de outra pessoa 5 vezes bloqueia essa conta por 15 min.
 */
export const LIMITES = {
  email: { maxFalhas: 5, janelaMs: 15 * 60_000, bloqueioMs: 15 * 60_000 },
  ip: { maxFalhas: 20, janelaMs: 15 * 60_000, bloqueioMs: 15 * 60_000 },
} as const;

export type TipoChave = keyof typeof LIMITES;
export interface ChaveLogin { tipo: TipoChave; valor: string }

const idDe = (c: ChaveLogin) => `${c.tipo}:${c.valor}`;

/** Segundos restantes de bloqueio (0 = liberado). Considera o maior entre as chaves. */
export async function segundosBloqueado(db: Db, chaves: ChaveLogin[], agora = Date.now()): Promise<number> {
  let maior = 0;
  for (const c of chaves) {
    const [r] = await db.select().from(tentativasLogin).where(eq(tentativasLogin.chave, idDe(c)));
    if (r?.bloqueadoAte) maior = Math.max(maior, Math.ceil((Date.parse(r.bloqueadoAte) - agora) / 1000));
  }
  return Math.max(0, maior);
}

/** Registra uma falha em cada chave; ao atingir o limite dentro da janela, bloqueia. */
export async function registrarFalha(db: Db, chaves: ChaveLogin[], agora = Date.now()): Promise<void> {
  await db.transaction(async (tx) => {
    for (const c of chaves) {
      const lim = LIMITES[c.tipo];
      const id = idDe(c);
      const [r] = await tx.select().from(tentativasLogin).where(eq(tentativasLogin.chave, id));
      const janelaVencida = !r || agora - Date.parse(r.janelaInicio) > lim.janelaMs;
      const falhas = janelaVencida ? 1 : r.falhas + 1;
      const bloquear = falhas >= lim.maxFalhas;
      const dados = {
        falhas: bloquear ? 0 : falhas,
        janelaInicio: new Date(janelaVencida || bloquear ? agora : Date.parse(r.janelaInicio)).toISOString(),
        // falha registrada durante um bloqueio vigente não o apaga
        bloqueadoAte: bloquear
          ? new Date(agora + lim.bloqueioMs).toISOString()
          : r?.bloqueadoAte && Date.parse(r.bloqueadoAte) > agora ? r.bloqueadoAte : null,
      };
      await tx.insert(tentativasLogin).values({ chave: id, ...dados }).onConflictDoUpdate({ target: tentativasLogin.chave, set: dados });
    }
    // limpeza oportunista: chaves antigas e sem bloqueio vigente (evita crescer com e-mails aleatórios)
    await tx.delete(tentativasLogin).where(lt(tentativasLogin.janelaInicio, new Date(agora - 24 * 3600_000).toISOString()));
  });
}

/** Login bem-sucedido: zera o contador da conta (o do IP continua valendo). */
export async function limparFalhas(db: Db, chave: ChaveLogin): Promise<void> {
  await db.delete(tentativasLogin).where(eq(tentativasLogin.chave, idDe(chave)));
}
