@echo off
setlocal
title My Tempo key
powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0cloud\owner.ps1"
pause
