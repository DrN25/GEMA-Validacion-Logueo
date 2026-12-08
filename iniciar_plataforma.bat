@echo off
echo ========================================================
echo   GEMA - Validacion Geomecanica (React + Vite Frontend)
echo ========================================================
echo.
start "GEMA Validacion Geomecanica (5177)" cmd /k "cd /d %~dp0frontend && npm run dev"
echo Servicio iniciado en:
echo   - Frontend: http://127.0.0.1:5177
