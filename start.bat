@echo off
cd /d "%~dp0"
start /b python -m http.server 8081 >nul 2>&1
timeout /t 3 >nul
echo ========================================
echo   Игра запущена по адресу:
echo   http://localhost:8081
echo ========================================
start http://localhost:8081
pause
