@echo off
chcp 65001 >nul
echo 正在停止学习系统服务...
taskkill /f /fi "WINDOWTITLE eq LearningBackend*" 2>nul
taskkill /f /fi "WINDOWTITLE eq LearningFrontend*" 2>nul
echo 服务已停止。
pause
