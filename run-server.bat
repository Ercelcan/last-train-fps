@echo off
title ULTIMO TREM - servidor local
cd /d "%~dp0"
echo.
echo  ==============================================
echo   ULTIMO TREM - FPS na Estacao de Trem
echo   Abrindo http://localhost:8321
echo   (nao feche esta janela durante o jogo)
echo  ==============================================
echo.
start "" http://localhost:8321
python -m http.server 8321
