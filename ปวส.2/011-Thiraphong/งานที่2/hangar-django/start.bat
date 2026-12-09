@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title Hangar - Setup and Run

echo ==============================================
echo   Hangar: ติดตั้งและรันโปรเจกต์ Django + Tailwind
echo ==============================================
echo.

if not exist manage.py (
  echo [ERROR] ไม่พบไฟล์ manage.py - ให้วาง start.bat ไว้ในโฟลเดอร์ hangar-django
  goto :fail
)
if not exist package.json (
  echo [ERROR] ไม่พบไฟล์ package.json - ต้อง copy โฟลเดอร์โปรเจกต์มาให้ครบ
  goto :fail
)

rem ---------- 1) Python ----------
call :findpython
if not defined PYEXE (
  echo [1/5] ไม่พบ Python กำลังติดตั้งผ่าน winget ...
  call :winget Python.Python.3.12 https://www.python.org/downloads/
  call :refreshpath
  call :findpython
)
if not defined PYEXE (
  echo [ERROR] ติดตั้ง Python ไม่สำเร็จ ให้ติดตั้งเองที่ https://www.python.org/downloads/
  echo         ^(ติ๊ก Add python.exe to PATH^) แล้วดับเบิลคลิก start.bat ใหม่
  start https://www.python.org/downloads/
  goto :fail
)
echo [1/5] Python พร้อมใช้งาน

rem ---------- 2) Node.js ----------
where npm >nul 2>&1
if errorlevel 1 (
  echo [2/5] ไม่พบ Node.js กำลังติดตั้งผ่าน winget ...
  call :winget OpenJS.NodeJS.LTS https://nodejs.org/
  call :refreshpath
)
where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] ติดตั้ง Node.js ไม่สำเร็จ ให้ติดตั้งเองที่ https://nodejs.org/ ^(รุ่น LTS^)
  echo         แล้วดับเบิลคลิก start.bat ใหม่
  start https://nodejs.org/
  goto :fail
)
echo [2/5] Node.js พร้อมใช้งาน

rem ---------- 3) venv + Django ----------
if not exist venv\Scripts\python.exe (
  echo [3/5] กำลังสร้าง venv ...
  %PYEXE% -m venv venv
  if errorlevel 1 goto :fail
)
if not exist venv\.deps_ok (
  echo [3/5] กำลังติดตั้ง Django ...
  if exist requirements.txt (
    venv\Scripts\python.exe -m pip install -r requirements.txt
  ) else (
    venv\Scripts\python.exe -m pip install django
  )
  if errorlevel 1 goto :fail
  echo ok> venv\.deps_ok
)
echo [3/5] Django พร้อมใช้งาน

rem ---------- 4) Tailwind (node_modules) ----------
if not exist node_modules\.bin\tailwindcss.cmd (
  echo [4/5] กำลังติดตั้ง Tailwind ...
  call npm install
  if errorlevel 1 goto :fail
)
echo [4/5] Tailwind พร้อมใช้งาน

rem ---------- 5) ฐานข้อมูล + รัน ----------
echo [5/5] กำลังเตรียมฐานข้อมูลและเปิดเซิร์ฟเวอร์ ...
venv\Scripts\python.exe manage.py migrate >nul
start "Tailwind" cmd /k "npm run dev"
start "Django" cmd /k "venv\Scripts\python.exe manage.py runserver"
timeout /t 6 >nul
start http://127.0.0.1:8000
echo.
echo เปิดเว็บแล้ว ถ้าหน้าเว็บ error ให้กดรีเฟรชอีกครั้ง
echo ปิดหน้าต่าง Tailwind และ Django เพื่อหยุดการทำงาน
timeout /t 5 >nul
exit /b 0

rem ================= subroutines =================
:findpython
set "PYEXE="
py -3 --version >nul 2>&1
if not errorlevel 1 (
  set "PYEXE=py -3"
  goto :eof
)
python --version >nul 2>&1
if not errorlevel 1 set "PYEXE=python"
goto :eof

:winget
where winget >nul 2>&1
if errorlevel 1 (
  echo [ERROR] เครื่องนี้ไม่มี winget ให้ติดตั้งเองที่ %~2
  start %~2
  goto :fail
)
winget install -e --id %~1 --silent --accept-package-agreements --accept-source-agreements
goto :eof

:refreshpath
set "SYSPATH="
set "USRPATH="
for /f "tokens=2,*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYSPATH=%%B"
for /f "tokens=2,*" %%A in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USRPATH=%%B"
call set "PATH=%SYSPATH%;%USRPATH%"
goto :eof

:fail
echo.
echo ติดตั้งหรือรันไม่สำเร็จ - ถ่ายภาพหน้าจอข้อความด้านบนแล้วส่งมาถามได้
pause
exit /b 1
