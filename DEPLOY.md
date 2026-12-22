# Deploy: Vercel + Turso

O app roda na Vercel e guarda os dados no Turso (SQLite hospedado). Em desenvolvimento, sem variáveis do Turso, usa um arquivo local em `data/kits.db`.

## 1. Turso
1. Crie o banco (região mais próxima da Vercel: `aws-us-east-2` combina com `iad1`).
2. Gere um token: painel do banco → **Create Token**. Ele dá acesso total ao banco: nunca vai para o git nem para o chat.
3. No `.env` local (ignorado pelo git):
   ```
   TURSO_DATABASE_URL=libsql://SEU-BANCO-SEU-USUARIO.aws-us-east-2.turso.io
   TURSO_AUTH_TOKEN=...
   ```

## 2. Carga inicial (do seu computador, apontando para o Turso)
```powershell
npm install --legacy-peer-deps
npm run db:migrate                  # cria as tabelas
npm run db:seed -- 2027-S1          # unidades e kits da planilha de rateio
npm run admin:criar -- seu@email.com "Seu Nome" "senha-forte-8+"
npm run sync                        # importa os colaboradores do RH
```
`db:migrate` também deve rodar a cada nova migration (`drizzle/`), antes de publicar a versão que a usa.

## 3. Vercel
Importe o repositório e cadastre em **Settings → Environment Variables**:

| Variável | Valor |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | do Turso |
| `AUTH_SECRET` | 32+ caracteres aleatórios (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `AUTH_COOKIE_SECURE` | `true` |
| `CRON_SECRET` | segredo aleatório; a Vercel o envia no cron e a rota `/api/sync` o exige |
| `RH_PROVIDER` e `BEEHOME_*` | credenciais do RH (ver `.env.example`) |

O `vercel.json` fixa a região `iad1` e agenda o sync diário às 09:00 UTC (06:00 em São Paulo) chamando `/api/sync`.

## 4. Segurança e LGPD
O sistema guarda nome e data de nascimento de colaboradores. Considere restringir o acesso (por exemplo, proteção de deploy da Vercel ou lista de IPs). O login bloqueia por 15 min após 5 senhas erradas no e-mail (20 por IP).

## 5. Backup
- `npm run backup` / `npm run restore` valem só para o SQLite local (desenvolvimento).
- No Turso use os recursos do próprio serviço (restauração a um ponto no tempo, conforme o plano) e, se quiser uma cópia externa, exporte o banco pelo painel (**Export Database**) periodicamente.
