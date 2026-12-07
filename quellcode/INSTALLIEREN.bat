@echo off
REM Installiert bzw. aktualisiert die Projekt-Plantafel (inkl. Node.js). Vorhandene Daten bleiben erhalten.
title Projekt-Plantafel - Installation
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Programm\windows\installieren.ps1"
echo.
pause
