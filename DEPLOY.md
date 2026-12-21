# Deploy e backup (servidor interno Windows)

## Requisitos
Node.js 20+ (testado em 24), acesso de Administrador, pasta do projeto no servidor.

## Primeira instalação
```powershell
npm install --legacy-peer-deps
copy .env.example .env        # edite: AUTH_SECRET, SYNC_TOKEN, RH_*, PORT (opcional)
npm run db:migrate                  # cria data\kits.db
npm run db:seed -- 2027-S1          # carga inicial das unidades/kits (planilha de rateio)
npm run admin:criar -- seu@email.com "Seu Nome" "senha-forte-8+"
npm run build
```
`AUTH_SECRET` é obrigatório (32+ caracteres aleatórios). Gere com:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Rodar como serviço (Agendador de Tarefas)
Em PowerShell **como Administrador**:
```powershell
.\deploy\windows\instalar.ps1                 # registra App (ao iniciar), Backup (02:00) e Sync RH (06:00)
Start-ScheduledTask KitsAniv-App
.\deploy\windows\instalar.ps1 -Remover        # desfaz
```
O app sobe na porta 3000 (ou `PORT` do `.env`) e aplica migrations ao iniciar (`npm run start:prod`).
Logs em `logs\`. Libere a porta no firewall do Windows só para a rede interna.
Se o acesso for por HTTPS (proxy reverso), defina `AUTH_COOKIE_SECURE=true`.

## Backup
- `npm run backup` — cópia consistente (segura com o app rodando), valida integridade, mantém os últimos `BACKUP_KEEP` (30) em `BACKUP_DIR` (`.\backups`).
- Aponte `BACKUP_DIR` para outro disco/compartilhamento de rede: backup na mesma máquina não protege contra falha do disco.
- Restaurar (**pare o app antes**: `Stop-ScheduledTask KitsAniv-App`):
  `npm run restore -- backups\kits-AAAA-MM-DD-hh-mm-ss.db` e depois `Start-ScheduledTask KitsAniv-App`.
  O banco anterior é preservado como `data\kits.db.antes-restore`.
- Teste a restauração periodicamente.

## Atualizar versão
```powershell
Stop-ScheduledTask KitsAniv-App
npm run backup; npm install --legacy-peer-deps; npm run build
Start-ScheduledTask KitsAniv-App     # migrations rodam ao iniciar
```

## Dados sensíveis (LGPD)
`data\` e `backups\` contêm nome e data de nascimento de colaboradores: restrinja o acesso às pastas (ACL) e ao `.env`.
