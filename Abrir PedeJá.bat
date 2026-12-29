@echo off
setlocal
title PedeJa
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local.ps1"
exit /b %errorlevel%
