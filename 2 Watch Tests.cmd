@echo off
title Watch the tests
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
set WATCH=1
call npm.cmd run test:e2e
pause
