# Registra 3 tarefas no Agendador de Tarefas (execute como Administrador):
#  KitsAniv-App     ao iniciar o Windows  -> servidor web
#  KitsAniv-Backup  todo dia 02:00        -> npm run backup
#  KitsAniv-Sync    todo dia 06:00        -> npm run sync (RH)
# Uso:  .\instalar.ps1 [-Remover] [-HoraBackup 02:00] [-HoraSync 06:00]
param([switch]$Remover, [string]$HoraBackup = "02:00", [string]$HoraSync = "06:00")
$ErrorActionPreference = "Stop"
$raiz = (Resolve-Path "$PSScriptRoot\..\..").Path
$nomes = "KitsAniv-App", "KitsAniv-Backup", "KitsAniv-Sync"

if ($Remover) { foreach ($n in $nomes) { Unregister-ScheduledTask -TaskName $n -Confirm:$false -ErrorAction SilentlyContinue }; "Tarefas removidas."; return }

$ps = "powershell.exe"
function Nova($nome, $argumentos, $gatilho) {
  $acao = New-ScheduledTaskAction -Execute $ps -Argument $argumentos -WorkingDirectory $raiz
  $cfg = New-ScheduledTaskSettingsSet -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 365) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $nome -Action $acao -Trigger $gatilho -Settings $cfg -RunLevel Highest -Force | Out-Null
  "Registrada: $nome"
}
Nova "KitsAniv-App"    "-NoProfile -ExecutionPolicy Bypass -File `"$raiz\deploy\windows\rodar-app.ps1`"" (New-ScheduledTaskTrigger -AtStartup)
Nova "KitsAniv-Backup" "-NoProfile -Command `"Set-Location '$raiz'; npm run backup *>> logs\backup.log`"" (New-ScheduledTaskTrigger -Daily -At $HoraBackup)
Nova "KitsAniv-Sync"   "-NoProfile -Command `"Set-Location '$raiz'; npm run sync *>> logs\sync.log`"" (New-ScheduledTaskTrigger -Daily -At $HoraSync)
"Pronto. Inicie o app agora com: Start-ScheduledTask KitsAniv-App"
