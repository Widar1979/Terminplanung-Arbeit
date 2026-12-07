# =====================================================================
#  Projekt-Plantafel – Installation / Update (Windows 10/11)
#  Aufruf über INSTALLIEREN.bat. Kann jederzeit erneut ausgeführt werden
#  (z. B. für ein Update) – vorhandene Daten werden NIE gelöscht oder überschrieben.
# =====================================================================
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Quelle = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
try { $Host.UI.RawUI.WindowTitle = 'Projekt-Plantafel - Installation' } catch {}

function Titel([string]$t) { Write-Host ''; Write-Host ('== ' + $t + ' ==') -ForegroundColor Cyan }
function Ok([string]$t)    { Write-Host ('   OK   ' + $t) -ForegroundColor Green }
function Info([string]$t)  { Write-Host ('   ' + $t) }
function Warn([string]$t)  { Write-Host ('   !    ' + $t) -ForegroundColor Yellow }
function Frage([string]$t, [string]$std) { $a = Read-Host ('   ' + $t); if ([string]::IsNullOrWhiteSpace($a)) { return $std }; return $a.Trim() }
function JaNein([string]$t, [bool]$std = $true) {
  $s = 'j/N'; if ($std) { $s = 'J/n' }
  $a = Read-Host ('   ' + $t + ' [' + $s + ']')
  if ([string]::IsNullOrWhiteSpace($a)) { return $std }
  return ($a.Trim() -match '^(j|ja|y|yes)$')
}
function Finde-Node {
  $c = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @("$env:ProgramFiles\nodejs\node.exe", "${env:ProgramFiles(x86)}\nodejs\node.exe", "$env:LOCALAPPDATA\Programs\nodejs\node.exe")) { if (Test-Path $p) { return $p } }
  return $null
}
function Node-Version([string]$p) { try { $v = (& $p --version) -replace '^v', ''; return [version]$v } catch { return $null } }
function Inhalt([string]$f) {
  try { $j = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json; return ('' + @($j.projects).Count + ' Projekte, ' + @($j.services).Count + ' Einsaetze, ' + @($j.absences).Count + ' Urlaube') }
  catch { return 'nicht lesbar' }
}

Write-Host ''
Write-Host '  ==============================================' -ForegroundColor Cyan
Write-Host '     Projekt-Plantafel  -  Installation / Update' -ForegroundColor Cyan
Write-Host '  ==============================================' -ForegroundColor Cyan
Info 'Vorhandene Daten werden nie geloescht oder ueberschrieben.'

try {
  # ------------------------------------------------------------------
  Titel '1/7  Installationsordner'
  $Ziel = Frage 'Installationsordner (Enter = C:\Plantafel)' 'C:\Plantafel'
  $Ziel = [IO.Path]::GetFullPath($Ziel).TrimEnd('\')
  $gleich = ($Ziel -ieq $Quelle)
  Ok $Ziel

  # ------------------------------------------------------------------
  Titel '2/7  Laufende Plantafel pruefen'
  $w = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" | Where-Object { $_.CommandLine -like '*waechter.ps1*' -and $_.ProcessId -ne $PID })
  $s = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*server.js*' })
  if (($w.Count + $s.Count) -gt 0) {
    Warn 'Es laeuft noch eine Plantafel. Sie wird fuer die Installation beendet.'
    Info '(Jede Aenderung wird sofort gespeichert - dabei geht nichts verloren.)'
    $w | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    $s | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*Plantafel-Kiosk*' } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
    Ok 'Beendet'
  } else { Ok 'Keine laufende Plantafel' }

  # ------------------------------------------------------------------
  Titel '3/7  Node.js'
  $node = Finde-Node; $brauchtNode = $true
  if ($node) {
    $v = Node-Version $node
    if ($v -and $v.Major -ge 18) { Ok ('Node.js ' + $v + ' ist bereits installiert'); $brauchtNode = $false }
    else { Warn ('Node.js ' + $v + ' ist zu alt - wird aktualisiert') }
  } else { Info 'Node.js fehlt - wird automatisch heruntergeladen und installiert (LTS, ca. 30 MB, ohne Zusatzwerkzeuge).' }

  # ------------------------------------------------------------------
  Titel '4/7  Einrichtung mit Administratorrechten'
  Info 'Windows fragt gleich nach Administratorrechten (Node.js, Ordnerrechte, Firewall-Freigabe).'
  Info 'Bitte mit "Ja" bestaetigen.'
  $prot = Join-Path $env:TEMP 'plantafel-installation.log'
  Remove-Item $prot -ErrorAction SilentlyContinue
  $adminArgs = '-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $PSScriptRoot 'installieren-admin.ps1') + '" -Ziel "' + $Ziel + '" -Protokoll "' + $prot + '"'
  if ($brauchtNode) { $adminArgs += ' -NodeInstallieren' }
  try { Start-Process powershell.exe -Verb RunAs -ArgumentList $adminArgs -Wait | Out-Null }
  catch { Warn 'Administratorrechte wurden nicht erteilt - Node.js/Firewall muessen ggf. von Hand eingerichtet werden.' }
  if (Test-Path $prot) { Get-Content $prot -Encoding UTF8 | ForEach-Object { Info $_ } }
  if ($brauchtNode) {
    $node = Finde-Node
    if (-not $node) {
      Write-Host ''
      Write-Host '   FEHLER: Node.js ist nicht installiert.' -ForegroundColor Red
      Info 'Bitte von https://nodejs.org die Windows-Installer-Datei (.msi, Version "LTS") laden und installieren.'
      Info 'Die Frage nach "Tools for Native Modules" mit NEIN beantworten (Haken weglassen).'
      Info 'Danach INSTALLIEREN.bat erneut ausfuehren.'
      exit 1
    }
    Ok ('Node.js ' + (Node-Version $node) + ' ist installiert')
  }
  New-Item -ItemType Directory -Force -Path $Ziel | Out-Null

  # ------------------------------------------------------------------
  Titel '5/7  Programm kopieren'
  if ($gleich) { Ok 'Das Programm liegt bereits im Installationsordner' }
  else {
    # robocopy kopiert nur – es loescht nichts. Datenordner werden ausgeschlossen.
    $null = & robocopy (Join-Path $Quelle 'Programm') (Join-Path $Ziel 'Programm') /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP /XD data Daten demo-daten Daten-Demo
    if ($LASTEXITCODE -ge 8) { throw ('Kopieren fehlgeschlagen (robocopy ' + $LASTEXITCODE + ')') }
    foreach ($d in @('INSTALLIEREN.bat', 'Plantafel starten.bat', 'Plantafel neu starten.bat', 'Plantafel beenden.bat', 'Demo starten.bat')) {
      Copy-Item (Join-Path $Quelle $d) $Ziel -Force
    }
    if (-not (Test-Path (Join-Path $Ziel 'einstellungen.txt'))) { Copy-Item (Join-Path $Quelle 'einstellungen.txt') $Ziel }
    $anl = Join-Path $Ziel 'Anleitungen'; New-Item -ItemType Directory -Force -Path $anl | Out-Null
    Get-ChildItem $Quelle -Filter *.pdf | Copy-Item -Destination $anl -Force
    Ok ('Programm nach ' + $Ziel + ' kopiert')
  }
  Get-ChildItem $Ziel -Recurse -File -Include *.ps1, *.bat, *.js -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue
  $LASTEXITCODE = 0

  # ------------------------------------------------------------------
  Titel '6/7  Daten'
  $zDaten = Join-Path $Ziel 'Daten'
  $zDatei = Join-Path $zDaten 'plantafel.json'
  if (Test-Path $zDatei) { Ok ('Vorhandene Daten bleiben erhalten: ' + (Inhalt $zDatei)) }
  else {
    Info 'Suche nach vorhandenen Plantafel-Daten (z. B. von einem frueheren Test) ...'
    $kand = @()
    foreach ($o in @((Join-Path $Quelle 'Daten'), (Join-Path $Quelle 'Programm\data'), (Join-Path $Quelle 'data'), (Join-Path $Ziel 'data'), (Join-Path $Ziel 'Programm\data'))) {
      $f = Join-Path $o 'plantafel.json'; if (Test-Path $f) { $kand += Get-Item $f }
    }
    $wo = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:USERPROFILE 'Downloads'), [Environment]::GetFolderPath('MyDocuments'))
    $wo += @(Get-ChildItem 'C:\' -Directory -Filter '*plantafel*' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
    foreach ($ort in $wo) {
      if ($ort -and (Test-Path $ort)) {
        $kand += @(Get-ChildItem $ort -Filter 'plantafel.json' -Recurse -Depth 6 -File -ErrorAction SilentlyContinue |
                   Where-Object { $_.FullName -notmatch '\\(sicherungen|demo-daten|Daten-Demo)\\' })
      }
    }
    $kand = @($kand | Sort-Object FullName -Unique | Sort-Object LastWriteTime -Descending)
    $wahl = $null
    if ($kand.Count -eq 0) {
      Info 'Keine vorhandenen Daten gefunden.'
      $p = Frage 'Pfad zu einer vorhandenen plantafel.json eingeben (Enter = mit leerer Tafel starten)' ''
      if ($p -and (Test-Path $p)) { $wahl = Get-Item $p }
    } else {
      Info 'Gefundene Plantafel-Daten (neueste zuerst):'
      for ($i = 0; $i -lt $kand.Count; $i++) {
        Info ('  [' + ($i + 1) + ']  ' + $kand[$i].LastWriteTime.ToString('dd.MM.yyyy HH:mm') + '   ' + $kand[$i].FullName)
        Info ('        ' + (Inhalt $kand[$i].FullName))
      }
      $a = Frage 'Welche Daten uebernehmen? Nummer (Enter = 1), 0 = keine, oder Pfad zu einer plantafel.json' '1'
      if ($a -match '^\d+$') { if ([int]$a -ge 1 -and [int]$a -le $kand.Count) { $wahl = $kand[[int]$a - 1] } }
      elseif (Test-Path $a) { $wahl = Get-Item $a }
    }
    New-Item -ItemType Directory -Force -Path $zDaten | Out-Null
    if ($wahl) {
      Copy-Item $wahl.FullName $zDatei
      $sb = Join-Path $wahl.DirectoryName 'sicherungen'
      if (Test-Path $sb) { $null = & robocopy $sb (Join-Path $zDaten 'sicherungen') /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP; $LASTEXITCODE = 0 }
      Ok ('Daten uebernommen (' + (Inhalt $zDatei) + '). Das Original bleibt unveraendert: ' + $wahl.FullName)
    } else { Ok 'Die Tafel startet leer. Techniker und Mitarbeiter unter Einstellungen eintragen.' }
  }

  # ------------------------------------------------------------------
  Titel '7/7  Einstellungen und Verknuepfungen'
  $cfgDatei = Join-Path $Ziel 'einstellungen.txt'
  $cfgText = Get-Content $cfgDatei -Raw -Encoding UTF8
  $wand = JaNein 'Ist dieser PC am Wandbildschirm (Vollbild-Anzeige starten und ueberwachen)?' $true
  $cfgText = $cfgText -replace '(?m)^WANDANZEIGE=.*$', ('WANDANZEIGE=' + $(if ($wand) { 'ja' } else { 'nein' }))
  if ($wand) {
    $mon = Frage 'Auf welchem Monitor? Enter = Hauptmonitor, sonst Position z. B. 1920,0 (rechts daneben)' ''
    if ($mon -match '^-?\d+,-?\d+$') { $cfgText = $cfgText -replace '(?m)^MONITOR_POSITION=.*$', ('MONITOR_POSITION=' + $mon) }
  }
  [IO.File]::WriteAllText($cfgDatei, $cfgText, (New-Object System.Text.UTF8Encoding($true)))
  Ok 'einstellungen.txt gespeichert'

  $sh = New-Object -ComObject WScript.Shell
  function Lnk([string]$datei, [string]$ziel, [string]$icon, [string]$text) {
    $l = $sh.CreateShortcut($datei); $l.TargetPath = $ziel; $l.WorkingDirectory = (Split-Path $ziel); $l.WindowStyle = 7
    $l.IconLocation = $icon; $l.Description = $text; $l.Save()
  }
  $desk = [Environment]::GetFolderPath('Desktop')
  $ico1 = Join-Path $Ziel 'Programm\windows\plantafel.ico'
  $ico2 = Join-Path $Ziel 'Programm\windows\neustart.ico'
  Lnk (Join-Path $desk 'Plantafel starten.lnk') (Join-Path $Ziel 'Plantafel starten.bat') $ico1 'Projekt-Plantafel starten'
  Lnk (Join-Path $desk 'Plantafel neu starten.lnk') (Join-Path $Ziel 'Plantafel neu starten.bat') $ico2 'Projekt-Plantafel neu starten, falls sie nicht reagiert'
  Ok 'Verknuepfungen auf dem Desktop angelegt'
  $auto = Join-Path ([Environment]::GetFolderPath('Startup')) 'Plantafel starten.lnk'
  if (JaNein 'Plantafel beim Anmelden an Windows automatisch starten?' $true) {
    Lnk $auto (Join-Path $Ziel 'Plantafel starten.bat') $ico1 'Projekt-Plantafel starten'
    Ok 'Autostart eingerichtet'
  } elseif (Test-Path $auto) { Remove-Item $auto; Ok 'Autostart entfernt' }

  # ------------------------------------------------------------------
  Write-Host ''
  Write-Host '  ==============================================' -ForegroundColor Green
  Write-Host '     Installation abgeschlossen' -ForegroundColor Green
  Write-Host '  ==============================================' -ForegroundColor Green
  $port = '8080'; if ($cfgText -match '(?m)^PORT=(\d+)') { $port = $matches[1] }
  Info ('Starten:            Desktop-Symbol "Plantafel starten"')
  Info ('Falls sie haengt:   Desktop-Symbol "Plantafel neu starten"')
  Info ('Auf diesem PC:      http://localhost:' + $port)
  try {
    Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
      ForEach-Object { Info ('Fuer Arbeitsplaetze: http://' + $_.IPAddress + ':' + $port) }
  } catch {}
  Info ('Daten:              ' + $zDaten)
  Write-Host ''
  if (JaNein 'Plantafel jetzt starten?' $true) { Start-Process -FilePath (Join-Path $Ziel 'Plantafel starten.bat') -WorkingDirectory $Ziel -WindowStyle Minimized }
}
catch {
  Write-Host ''
  Write-Host ('   FEHLER: ' + $_.Exception.Message) -ForegroundColor Red
  Info 'Die Installation wurde abgebrochen. Vorhandene Daten wurden nicht veraendert.'
  exit 1
}
