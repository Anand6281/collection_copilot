@echo off
title Real app
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
echo Open http://localhost:3000 when you see Ready
call npm.cmd run dev
pause
