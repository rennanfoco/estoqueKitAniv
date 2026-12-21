# Executa o app em produção. Registrado como tarefa agendada "ao iniciar" pelo instalar.ps1.
$ErrorActionPreference = "Stop"
Set-Location (Resolve-Path "$PSScriptRoot\..\..")
New-Item -ItemType Directory -Force logs | Out-Null
npm run start:prod *>> logs\app.log
