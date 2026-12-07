@echo off
REM Startet eine DEMO-Plantafel mit Beispieldaten (eigener Ordner "Daten-Demo", Port 8090).
REM Die echten Daten werden dabei NICHT veraendert. Fenster schliessen = Demo beenden.
cd /d "%~dp0"
title Plantafel DEMO  (Fenster schliessen = Demo beenden)
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if not defined NODE goto nonode
set "DEMO=1"
set "DATA_DIR=%~dp0Daten-Demo"
set "PORT=8090"
start "" /min powershell.exe -NoProfile -Command "Start-Sleep 3; $p = Get-Content -Path '%~dp0Daten-Demo\port.txt' -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $p) { $p = 8090 }; Start-Process ('http://localhost:' + $p)"
"%NODE%" "%~dp0Programm\server.js"
echo.
echo Demo beendet. Zum Zuruecksetzen den Ordner "Daten-Demo" loeschen.
pause
exit /b

:nonode
echo Node.js wurde nicht gefunden. Bitte zuerst INSTALLIEREN.bat ausfuehren.
pause
