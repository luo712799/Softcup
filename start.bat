@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   个性化学习多智能体系统 - 开发模式启动
echo ============================================
echo.
echo [1/2] 启动后端 (端口 8000)...
start "LearningBackend" cmd /c "cd /d "%~dp0backend" && if exist .venv\Scripts\python.exe (.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000) else (python -m uvicorn app.main:app --host 0.0.0.0 --port 8000)"
echo [2/2] 启动前端 (端口 5173)...
start "LearningFrontend" cmd /c "cd /d "%~dp0frontend" && npx vite --host 0.0.0.0 --port 5173"
echo.
echo ============================================
echo   后端: http://localhost:8000
echo   前端: http://localhost:5173
echo   API文档: http://localhost:8000/docs
echo ============================================
echo.
echo 按任意键关闭此窗口（不会停止服务）
pause >nul
