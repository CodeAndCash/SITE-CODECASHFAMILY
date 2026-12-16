@echo off
setlocal
cd /d "%~dp0"
title C and C Family - local preview
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22 or newer from https://nodejs.org/
  pause
  exit /b 1
)
set "HOST=127.0.0.1"
set "PORT=4173"
set "DATA_DIR="
set "ADMIN_PASSWORD="
node -e "fetch('http://127.0.0.1:4173/api/status',{signal:AbortSignal.timeout(1000)}).then(r=>r.json()).then(j=>process.exit(typeof j.setup==='boolean'?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://127.0.0.1:4173/"
  exit /b
)
echo Website:  http://127.0.0.1:4173/
echo Editor:   http://127.0.0.1:4173/admin
echo Leave this window open while editing. Press Ctrl+C to stop.
start "" /b node -e "setTimeout(()=>require('node:child_process').exec('start http://127.0.0.1:4173/'),1100)"
node server.mjs
if errorlevel 1 pause

