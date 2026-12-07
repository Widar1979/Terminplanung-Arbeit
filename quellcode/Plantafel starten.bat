@echo off
REM Startet die Projekt-Plantafel (Server + Waechter + ggf. Wandanzeige).
REM Mehrfaches Starten schadet nicht - es laeuft immer nur eine Plantafel.
cd /d "%~dp0"
start "Plantafel-Waechter" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Programm\windows\waechter.ps1" -Basis "%~dp0."
