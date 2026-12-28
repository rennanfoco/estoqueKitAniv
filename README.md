# Kits de Aniversário

Controle de estoque dos kits entregues aos colaboradores no aniversário. Kits sem nome que sobram
quando alguém é desligado voltam ao estoque e são realocados, evitando nova fabricação.

Next.js (App Router) + TypeScript · Turso/libSQL (Drizzle ORM; SQLite em arquivo no desenvolvimento) · Tailwind · Vitest.
Instalação, deploy e backup: [DEPLOY.md](DEPLOY.md).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm test` | testes (Vitest) |
| `npm run lint` / `npm run typecheck` | lint / tipos |
| `npm run db:migrate` | aplica migrations (`drizzle/`) |
| `npm run db:seed -- 2027-S1` | carga inicial (unidades e kits da planilha de rateio) |
| `npm run admin:criar -- email "Nome" senha` | cria/atualiza um administrador |
| `npm run sync` | sincroniza com o RH (usado pelo agendador) |
| `npm run backup` / `npm run restore -- <arquivo>` | backup e restauração do banco |
| `npx drizzle-kit generate` | gera migration após mudar `src/db/schema.ts` |

Configuração por variáveis de ambiente no `.env` (modelo em `.env.example`).

## Estrutura

```
src/
  app/            Rotas do Next: só composição de página (sem regra de negócio)
  modules/        Um módulo por domínio
    estoque/        remessas, kits, ajuste/baixa e a conta de sobra e falta (previsao.ts)
    colaboradores/  aniversariantes, desligamento manual, importação CSV
    rh/             integração com o RH: config, mapeamento, providers, sincronização
    relatorios/     consultas e exportação CSV
    auth/           senha (scrypt), sessão (cookie assinado), guardas
    usuarios/       gestão de usuários
  shared/         formatação, CSV e componentes de UI genéricos
  config/env.ts   único ponto de leitura de variáveis de ambiente
  db/             schema (Drizzle) e conexão
  proxy.ts        barreira de login (sem cookie -> /login)
drizzle/          migrations SQL
scripts/          CLI operacional (seed, backup, sync, admin)
vercel.json        região e cron do sync (6h e 17h de Brasília)
```

Convenções dos módulos:
- `*.ts` de serviço recebem `db` como argumento (testáveis com banco em memória) e não conhecem Next.
- `actions.ts` (`"use server"`) é a única camada que chama guardas de auth e `revalidatePath`.
- `queries.ts` só lê; `index.ts` expõe a API pública do módulo para os demais.
- Dependências entre módulos seguem um sentido: `rh` → `estoque`, `colaboradores` → `estoque`, `relatorios` → `estoque`.
- Operações que mexem em estoque usam transações e registram em `movimentacoes` (log imutável).

## Regras centrais
1. Remessa cria um kit rastreável por unidade.
2. Não há reserva: o kit sai do estoque sozinho no dia do aniversário (calculado na hora).
3. Tem kit quem já estava admitido e não tinha sido desligado na data; desligado antes vira sobra.
4. A sobra de um semestre abate a compra do seguinte; uma unidade não cobre a falta de outra sozinha; o admin pode registrar uma doação entre unidades na tela Estoque.
5. Quem some da resposta do RH **não** é tratado como desligado.
6. Aniversário vem do RH só com dia e mês; o ano é guardado como `0000`.

## Integração com o RH
`RH_PROVIDER=mock | http | beehome`. Cada provider está em `src/modules/rh/providers/` e devolve a lista
no formato de `src/modules/rh/types.ts`; o mapeamento de campos é configurável (`RH_FIELD_MAP`).
Para um novo sistema, crie um provider e registre-o em `providers/index.ts`.
