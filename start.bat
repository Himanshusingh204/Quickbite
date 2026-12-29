@echo off
cd /d "%~dp0"
if not exist node_modules call npm install || goto :end
call npm run build || goto :end
start "" http://localhost:3001
node server.js
:end
pause
