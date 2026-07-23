@echo off
echo Starting CoinMaker...
echo Backend: http://localhost:3001
echo Frontend: http://localhost:5173
echo.
start "CoinMaker-API" cmd /c "node server/index.js"
timeout /t 2 >nul
npx vite --open
