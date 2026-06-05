@echo off
title PHANTOM - Telegram AI Dashboard
echo.
echo  ====================================================
echo   PHANTOM // TELEGRAM AI INFILTRATOR
echo  ====================================================
echo.

cd /d "%~dp0"

if not exist node_modules (
    echo [*] Cai dat dependencies lan dau...
    npm install
    if errorlevel 1 (
        echo [!] Loi khi cai dat. Kiem tra ket noi mang.
        pause
        exit /b 1
    )
)

echo [*] Don dep tien trinh cu...
taskkill /f /im electron.exe 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 " 2^>nul') do taskkill /f /pid %%a 2>nul
timeout /t 2 /nobreak >nul

echo [*] Khoi dong PHANTOM...
echo.

set ELECTRON_RUN_AS_NODE=
npm run dev
