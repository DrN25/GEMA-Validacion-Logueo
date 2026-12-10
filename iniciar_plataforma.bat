@echo off
chcp 65001 >nul
setlocal EnableExtensions
title Validacion Geomecanica - React + Vite (Local)

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo =======================================================================
echo          VALIDACION GEOMECANICA - SERVIDOR LOCAL (React + Vite)
echo =======================================================================
echo.

echo [1/3] Verificando Node.js y npm...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js no esta instalado o no fue agregado al PATH.
    pause
    exit /b 1
)

echo [2/3] Verificando dependencias de frontend (node_modules)...
pushd "%ROOT%\frontend"
if not exist "node_modules\.bin\vite.cmd" (
    echo Instalando paquetes npm [esto solo ocurre la primera vez]...
    call npm.cmd install --no-audit --no-fund
    if %errorlevel% neq 0 (
        popd
        echo ERROR instalando dependencias npm.
        pause
        exit /b 1
    )
)
popd

echo [3/3] Iniciando frontend en http://127.0.0.1:5177 ...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5177 " ^| findstr LISTENING') do taskkill /t /f /pid %%a >nul 2>&1

start "Validacion Geomecanica (5177)" /D "%ROOT%\frontend" cmd /k npm.cmd run dev -- --host 127.0.0.1 --port 5177

echo.
echo Servicio iniciado en:
echo   - Frontend: http://127.0.0.1:5177
echo.
timeout /t 3 /nobreak >nul 2>&1
start "" "http://127.0.0.1:5177"

echo Presiona ENTER en esta ventana para apagar el servidor...
pause >nul

echo Apagando servidor...
taskkill /fi "WINDOWTITLE eq Validacion Geomecanica (5177)*" /t /f >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5177 " ^| findstr LISTENING') do taskkill /t /f /pid %%a >nul 2>&1
echo Listo.
