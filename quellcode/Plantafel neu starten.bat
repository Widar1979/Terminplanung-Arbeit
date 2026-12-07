@echo off
REM Startet die Plantafel neu - z. B. wenn sie nicht mehr reagiert. Es gehen keine Daten verloren.
cd /d "%~dp0"
title Plantafel wird neu gestartet ...
echo Plantafel wird neu gestartet ...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Programm\windows\beenden.ps1" -Basis "%~dp0."
timeout /t 3 >nul
start "Plantafel-Waechter" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Programm\windows\waechter.ps1" -Basis "%~dp0."
