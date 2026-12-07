# =====================================================================
#  Projekt-Plantafel – Wächter
#  Startet den Server und (optional) die Wandanzeige und hält beides am Laufen:
#   - Server abgestürzt            -> Neustart
#   - Server antwortet nicht mehr  -> Neustart (nach 3 Fehlversuchen, ca. 45 s)
#   - Wandanzeige geschlossen      -> wird wieder geöffnet
#   - Wandanzeige hängt            -> wird neu gestartet (nach ca. 1 Minute)
#  Gestartet von "Plantafel starten.bat". Beenden mit "Plantafel beenden.bat".
# =====================================================================
param([string]$Basis)
$ErrorActionPreference = 'Continue'
if (-not $Basis) { $Basis = Split-Path -Parent (Split-Path -Parent $PSScriptRoot) }
$Basis = (Resolve-Path $Basis).Path.TrimEnd('\', '.')
if (-not (Test-Path (Join-Path $Basis 'Programm'))) { $Basis = Split-Path -Parent (Split-Path -Parent $PSScriptRoot) }
$Prog  = Join-Path $Basis 'Programm'
$Daten = Join-Path $Basis 'Daten'
$Logs  = Join-Path $Daten 'protokoll'
New-Item -ItemType Directory -Force -Path $Logs | Out-Null
try { $Host.UI.RawUI.WindowTitle = 'Plantafel-Waechter  (bitte nicht schliessen - beenden mit "Plantafel beenden")' } catch {}

function Log([string]$t) {
  $z = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $t
  Write-Host $z
  $f = Join-Path $Logs 'waechter.log'
  try {
    if ((Test-Path $f) -and (Get-Item $f).Length -gt 1MB) { Move-Item $f (Join-Path $Logs 'waechter.alt.log') -Force }
    Add-Content -Path $f -Value $z -Encoding UTF8
  } catch {}
}
function Meldung([string]$t) {
  try { (New-Object -ComObject WScript.Shell).Popup($t, 0, 'Projekt-Plantafel', 48) | Out-Null } catch {}
}

# ---------- Einstellungen ----------
$cfg = @{ PORT = '8080'; WANDANZEIGE = 'ja'; MONITOR_POSITION = ''; SERVER = '' }
$cfgDatei = Join-Path $Basis 'einstellungen.txt'
if (Test-Path $cfgDatei) {
  foreach ($zeile in (Get-Content $cfgDatei -Encoding UTF8)) {
    if ($zeile -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$') { $cfg[$matches[1]] = $matches[2] }
  }
}
$wand   = $cfg.WANDANZEIGE -match '^(ja|j|yes|y|1|true)$'
$extern = ([string]$cfg.SERVER).Trim() -replace '^https?://', '' -replace '/+$', ''

function Url {
  if ($extern) { return 'http://' + $extern }
  $p = $cfg.PORT
  $pf = Join-Path $Daten 'port.txt'
  if (Test-Path $pf) { $x = (Get-Content $pf -ErrorAction SilentlyContinue | Select-Object -First 1); if ($x) { $p = $x.Trim() } }
  return 'http://localhost:' + $p
}
function Gesund {
  try {
    $q = [System.Net.HttpWebRequest]::Create((Url) + '/api/health')
    $q.Proxy = $null; $q.Timeout = 8000; $q.ReadWriteTimeout = 8000
    $r = $q.GetResponse(); $ok = ([int]$r.StatusCode -eq 200); $r.Close(); return $ok
  } catch { return $false }
}

# ---------- Nur ein Wächter gleichzeitig ----------
$mutex = New-Object System.Threading.Mutex($false, 'Local\ProjektPlantafelWaechter')
if (-not $mutex.WaitOne(0)) {
  Write-Host 'Die Plantafel laeuft bereits.'
  if (-not $wand) { Start-Process (Url) }
  Start-Sleep -Seconds 2
  exit
}

# ---------- Server ----------
function Finde-Node {
  $c = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @("$env:ProgramFiles\nodejs\node.exe", "${env:ProgramFiles(x86)}\nodejs\node.exe", "$env:LOCALAPPDATA\Programs\nodejs\node.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}
function Starte-Server {
  $node = Finde-Node
  if (-not $node) {
    Log 'FEHLER: Node.js wurde nicht gefunden.'
    Meldung "Node.js wurde nicht gefunden.`n`nBitte INSTALLIEREN.bat ausfuehren (installiert Node.js automatisch)."
    return $null
  }
  $env:PORT = $cfg.PORT
  $env:DATA_DIR = $Daten
  $out = Join-Path $Logs 'server.log'
  $err = Join-Path $Logs 'server-fehler.log'
  foreach ($f in @($out, $err)) { if (Test-Path $f) { Move-Item $f ($f -replace '\.log$', '.vorher.log') -Force -ErrorAction SilentlyContinue } }
  $p = Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $Prog 'server.js') + '"') -WorkingDirectory $Prog `
         -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
  $null = $p.Handle            # nötig, damit der Exit-Code später lesbar ist
  Log ("Server gestartet (Prozess " + $p.Id + ")")
  return $p
}

# ---------- Wandanzeige ----------
$Profil = Join-Path $env:LOCALAPPDATA 'Plantafel-Kiosk'
function Kiosk-Prozesse {
  @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*Plantafel-Kiosk*' })
}
function Finde-Browser {
  foreach ($p in @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
                   "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
                   "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  return $null
}
$standardBrowserGeoeffnet = $false
function Starte-Anzeige {
  $b = Finde-Browser
  if (-not $b) {
    if (-not $script:standardBrowserGeoeffnet) { Start-Process (Url); $script:standardBrowserGeoeffnet = $true; Log 'Edge/Chrome nicht gefunden - Standardbrowser geoeffnet (Taste F = Vollbild)' }
    return
  }
  $a = @('--kiosk', (Url), '--edge-kiosk-type=fullscreen', '--no-first-run', '--noerrdialogs', '--disable-session-crashed-bubble',
         ('--user-data-dir="' + $Profil + '"'))
  if ($cfg.MONITOR_POSITION) { $a += ('--window-position=' + $cfg.MONITOR_POSITION) }
  Start-Process -FilePath $b -ArgumentList $a
  Log 'Wandanzeige gestartet'
}

# ---------- Hauptschleife ----------
Log ("Waechter gestartet - Ordner: " + $Basis + $(if ($extern) { " - Server: " + $extern } else { '' }) + $(if ($wand) { ' - mit Wandanzeige' } else { '' }))
$server = $null; $fremd = $false; $fehler = 0; $haengt = 0; $seit = Get-Date; $browserAuf = $false

while ($true) {
  # --- Server überwachen (nur wenn dieser PC der Server ist) ---
  if (-not $extern) {
    if ($fremd) {
      # ein anderer, bereits laufender Server (z. B. von Hand gestartet) wird nur überwacht
      if (Gesund) { $fehler = 0 } else { $fehler++; if ($fehler -ge 3) { Log 'Vorhandener Server antwortet nicht mehr - starte eigenen'; $fremd = $false; $server = $null } }
    }
    elseif (($null -eq $server) -or $server.HasExited) {
      if ($null -ne $server) {
        if ($server.ExitCode -eq 2) { Log 'Server laeuft bereits in einem anderen Fenster - wird nur ueberwacht'; $fremd = $true; $fehler = 0 }
        else { Log ("Server wurde beendet (Code " + $server.ExitCode + ") - Neustart"); Start-Sleep -Seconds 3 }
      }
      if (-not $fremd) { $server = Starte-Server; $seit = Get-Date; $fehler = 0; Start-Sleep -Seconds 3 }
    }
    elseif (((Get-Date) - $seit).TotalSeconds -gt 30) {
      if (Gesund) { $fehler = 0 }
      else {
        $fehler++; Log ("Server antwortet nicht (" + $fehler + "/3)")
        if ($fehler -ge 3) {
          Log 'Server reagiert nicht - wird neu gestartet'
          Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
          Start-Sleep -Seconds 3; $server = $null; continue
        }
      }
    }
  }

  # --- Wandanzeige überwachen ---
  if ($wand) {
    $k = Kiosk-Prozesse
    if ($k.Count -eq 0) {
      if (Gesund) { Starte-Anzeige; $haengt = 0; Start-Sleep -Seconds 10 }
    } else {
      $fenster = @(Get-Process -Id ($k | ForEach-Object { $_.ProcessId }) -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 })
      if ($fenster.Count -gt 0 -and -not ($fenster | Where-Object { $_.Responding })) {
        $haengt++
        if ($haengt -ge 4) {
          Log 'Wandanzeige reagiert nicht - wird neu gestartet'
          $k | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
          $haengt = 0; Start-Sleep -Seconds 3; continue
        }
      } else { $haengt = 0 }
    }
  }
  elseif (-not $browserAuf -and (Gesund)) { Start-Process (Url); $browserAuf = $true }

  Start-Sleep -Seconds 15
}
