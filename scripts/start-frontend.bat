@echo off
cd /d "%~dp0.."
echo.
echo ============================================
echo   FOOD MENU - FRONTEND DEV SERVER
echo ============================================
echo.
echo Starting frontend on http://localhost:5173 ...
echo Make sure the backend is running first!
echo Press CTRL+C to stop.
echo.
npm run dev
