@echo off
REM Beendet Waechter, Server und Wandanzeige. Alle Daten sind gespeichert.
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Programm\windows\beenden.ps1" -Basis "%~dp0."
timeout /t 3 >nul
