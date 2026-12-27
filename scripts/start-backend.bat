@echo off
cd /d "%~dp0.."
echo.
echo ============================================
echo   FOOD MENU - BACKEND SERVER
echo ============================================
echo.
echo Starting backend on http://localhost:3001 ...
echo Press CTRL+C to stop.
echo.
node server.js
