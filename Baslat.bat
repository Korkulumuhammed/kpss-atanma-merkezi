@echo off
chcp 65001 >nul
title KPSS Atanma Merkezi — Yerel Sunucu (PC + Wi-Fi Telefon)
cd /d "%~dp0"

echo ============================================================
echo   KPSS ATANMA MERKEZI (P94 - 81,90) BASLATILIYOR...
echo ============================================================
echo.

set "NODE_DIR=C:\Program Files\nodejs"
if exist "%NODE_DIR%\npm.cmd" (
  set "PATH=%NODE_DIR%;%PATH%"
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [HATA] Node.js bulunamadi. Lutfen Node.js LTS kurulu oldugundan emin olun.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Ilk acilis: Paketler yukleniyor...
  call npm install
)

echo.
echo Bilgisayarinizda acilacak adres: http://localhost:5173
echo Ayni Wi-Fi agindaki telefonunuzdan "Network" satirindaki adresi acabilirsiniz.
echo.
start "" "http://localhost:5173"
call npm run dev
pause
