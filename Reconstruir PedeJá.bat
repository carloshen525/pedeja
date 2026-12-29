@echo off
setlocal
title PedeJa - Reconstruir
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local.ps1" -Rebuild
exit /b %errorlevel%
