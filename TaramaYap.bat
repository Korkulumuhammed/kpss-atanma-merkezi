@echo off
chcp 65001 >nul
title KPSS Atanma Merkezi — Canlı Kamu İlanı Taraması
cd /d "%~dp0"

set "NODE_DIR=C:\Program Files\nodejs"
if exist "%NODE_DIR%\npm.cmd" (
  set "PATH=%NODE_DIR%;%PATH%"
)

echo Resmi kamu kaynaklari (OSYM, Kamu Ilan, Kariyer Kapisi, ilan.gov.tr) taraniyor...
call npm run scrape
echo.
echo Tarama tamamlandi! Uygulamada "Veriyi Yenile" butonuna basabilirsiniz.
pause
