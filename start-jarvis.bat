@echo off
rem Starts JARVIS: the backend, the frontend, then opens the browser.
cd /d "%~dp0"

start "JARVIS backend" /D "%~dp0backend" cmd /k ""%~dp0backend\venv\Scripts\python.exe" -m uvicorn main:app"
start "JARVIS frontend" /D "%~dp0frontend" cmd /k "npm run dev"

rem Give the servers a few seconds to start, then open the app.
timeout /t 6 /nobreak >nul
start "" http://localhost:5173
