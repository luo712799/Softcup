@echo off
chcp 65001 >nul
title 智程 - 个性化学习多智能体系统

echo ========================================
echo   智程 - 个性化学习多智能体系统
echo ========================================
echo.

:: Check Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Python，请先安装 Python 3.10+
    pause
    exit /b 1
)

:: Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js，请先安装 Node.js 18+
    pause
    exit /b 1
)

:: Backend setup
echo [1/4] 配置后端环境...
cd /d "%~dp0backend"
if not exist ".venv" (
    python -m venv .venv
    echo 虚拟环境已创建
)
call .venv\Scripts\activate
pip install -r requirements.txt -q

:: Config check
if not exist ".env" (
    copy .env.example .env >nul
    echo [注意] 请编辑 backend\.env 填入你的 DeepSeek API Key
    start notepad .env
    echo 配置完成后按任意键继续...
    pause >nul
)

:: Frontend build
echo [2/4] 构建前端...
cd /d "%~dp0frontend"
if not exist "node_modules" (
    echo 安装前端依赖...
    call npm install
)
call npm run build

:: Start backend
echo [3/4] 启动后端服务 (端口 8000)...
cd /d "%~dp0backend"
start "智程-后端" cmd /c ".venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

:: Wait for backend
echo 等待后端启动...
timeout /t 3 /nobreak >nul

:: Open browser
echo [4/4] 打开浏览器...
start http://localhost:8000

echo.
echo ========================================
echo   系统已启动！
echo   访问地址: http://localhost:8000
echo   关闭此窗口不会停止服务
echo ========================================
pause
