@echo off
cd /d "%~dp0"
start "Tailwind" cmd /k npm run dev
start "Django" cmd /k venv\Scripts\python.exe manage.py runserver
timeout /t 4 >nul
start http://127.0.0.1:8000
