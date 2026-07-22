@echo off
chcp 65001 >/dev/null
title ÖÇ³Ì

echo ========================================
echo   ÖÇ³Ì
echo ========================================
echo.

python --version >/dev/null 2>&1
if %errorlevel% neq 0 (
    echo Python not found
    pause
    exit /b 1
)

node --version >/dev/null 2>&1
if %errorlevel% neq 0 (
    echo Node.js not found
    pause
    exit /b 1
)

cd /d "%~dp0backend"
if not exist ".venv" (
    echo Creating venv...
    python -m venv .venv
)
call .venv\Scriptsctivate
echo Installing backend deps...
pip install -r requirements.txt -q

if not exist ".env" (
    copy .env.example .env >/dev/null
    echo Please edit backend\.env to set your API Key
    start notepad .env
    pause
)

cd /d "%~dp0frontend"
if not exist "node_modules" (
    echo Installing frontend deps...
    call npm install
)
echo Building frontend...
call npm run build

cd /d "%~dp0backend"
echo Starting backend...
start "ZhiCheng" cmd /c ".venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

timeout /t 3 /nobreak >/dev/null
start http://localhost:8000

echo.
echo ========================================
echo   System started: http://localhost:8000
echo ========================================
pause
