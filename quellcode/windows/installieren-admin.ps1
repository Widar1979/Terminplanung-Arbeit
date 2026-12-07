# Projekt-Plantafel – Installationsschritte mit Administratorrechten (wird von installieren.ps1 aufgerufen)
param([string]$Ziel, [string]$Protokoll, [switch]$NodeInstallieren)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
try { $Host.UI.RawUI.WindowTitle = 'Projekt-Plantafel - Installation (Administrator)' } catch {}
function P([string]$t) { Write-Host $t; try { Add-Content -Path $Protokoll -Value $t -Encoding UTF8 } catch {} }

# ---------- 1. Node.js (LTS) ohne "Tools for Native Modules" ----------
if ($NodeInstallieren) {
  try {
    P 'Ermittle aktuelle Node.js-LTS-Version ...'
    $idx = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -UseBasicParsing
    $lts = $idx | Where-Object { $_.lts } | Select-Object -First 1
    $arch = 'x64'; if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { $arch = 'arm64' }
    $name = 'node-' + $lts.version + '-' + $arch + '.msi'
    $msi = Join-Path $env:TEMP $name
    P ('Lade ' + $name + ' herunter ...')
    Invoke-WebRequest -Uri ('https://nodejs.org/dist/' + $lts.version + '/' + $name) -OutFile $msi -UseBasicParsing
    # Prüfsumme kontrollieren (Schutz vor beschädigtem/manipuliertem Download)
    $sums = (Invoke-WebRequest -Uri ('https://nodejs.org/dist/' + $lts.version + '/SHASUMS256.txt') -UseBasicParsing).Content
    if ($sums -is [byte[]]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
    $zeile = ($sums -split "`n") | Where-Object { $_ -match ('\s' + [regex]::Escape($name) + '\s*$') } | Select-Object -First 1
    $soll = (($zeile -split '\s+')[0]).ToUpper()
    $ist = (Get-FileHash $msi -Algorithm SHA256).Hash.ToUpper()
    if (-not $soll -or $soll -ne $ist) { throw 'Pruefsumme des Downloads stimmt nicht - Installation abgebrochen.' }
    P ('Installiere Node.js ' + $lts.version + ' (Standardumfang, ohne Zusatzwerkzeuge) ...')
    $r = Start-Process msiexec.exe -ArgumentList ('/i "' + $msi + '" /qn /norestart') -Wait -PassThru
    if (@(0, 3010) -notcontains $r.ExitCode) { throw ('msiexec meldet Fehler ' + $r.ExitCode) }
    Remove-Item $msi -ErrorAction SilentlyContinue
    P ('OK: Node.js ' + $lts.version + ' installiert')
  } catch {
    P ('Direkter Download nicht moeglich: ' + $_.Exception.Message)
    if (Get-Command winget.exe -ErrorAction SilentlyContinue) {
      P 'Versuche Installation ueber winget ...'
      & winget.exe install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
      if (Test-Path "$env:ProgramFiles\nodejs\node.exe") { P 'OK: Node.js ueber winget installiert' } else { P 'FEHLER: Node.js konnte nicht installiert werden.' }
    } else { P 'FEHLER: Node.js konnte nicht installiert werden.' }
  }
}

# ---------- 2. Ordner mit Schreibrechten für alle Benutzer dieses PCs ----------
try {
  New-Item -ItemType Directory -Force -Path $Ziel | Out-Null
  $null = & icacls.exe $Ziel /grant '*S-1-5-32-545:(OI)(CI)M' /T /Q
  P ('OK: Ordner ' + $Ziel + ' eingerichtet')
} catch { P ('Hinweis Ordner: ' + $_.Exception.Message) }

# ---------- 3. Firewall: Zugriff aus dem Firmennetz erlauben (nicht aus öffentlichen Netzen) ----------
try {
  $node = "$env:ProgramFiles\nodejs\node.exe"
  if (-not (Test-Path $node)) { $c = Get-Command node.exe -ErrorAction SilentlyContinue; if ($c) { $node = $c.Source } }
  if (Test-Path $node) {
    Get-NetFirewallRule -DisplayName 'Projekt-Plantafel' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    New-NetFirewallRule -DisplayName 'Projekt-Plantafel' -Description 'Zugriff der Arbeitsplaetze auf die Plantafel' `
      -Direction Inbound -Action Allow -Program $node -Profile Private, Domain | Out-Null
    P 'OK: Firewall-Freigabe fuer das Firmennetz eingerichtet'
  }
} catch { P ('Hinweis Firewall: ' + $_.Exception.Message + ' - beim ersten Start ggf. "Zugriff zulassen" klicken.') }
