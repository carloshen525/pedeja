@echo off
setlocal
title PedeJa - Parar
cd /d "%~dp0"
docker compose stop app >nul 2>&1
echo.
echo PedeJa parado. O banco de dados continua preservado.
echo.
exit /b 0
