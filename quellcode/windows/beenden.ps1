# Projekt-Plantafel – beendet Wächter, Server und Wandanzeige dieses Ordners
param([string]$Basis)
if (-not $Basis) { $Basis = Split-Path -Parent (Split-Path -Parent $PSScriptRoot) }
$Basis = (Resolve-Path $Basis).Path.TrimEnd('\', '.')
$Prog = Join-Path $Basis 'Programm'
$n = 0
# 1. zuerst den Wächter, sonst startet er alles sofort wieder
Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*waechter.ps1*' -and $_.ProcessId -ne $PID } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $n++ }
# 2. Server dieses Programmordners (Daten werden bei jeder Änderung sofort gespeichert – es geht nichts verloren)
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like ('*' + $Prog + '*server.js*') } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $n++ }
# 3. Wandanzeige
Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*Plantafel-Kiosk*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Write-Host ("Plantafel beendet (" + $n + " Prozesse).")
