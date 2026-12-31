@echo off
title Demo
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
node scripts/demo.ts
pause
