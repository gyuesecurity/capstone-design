@echo off
setlocal
cd /d "%~dp0"

if not exist "server\main.py" if exist "capstone-design\start-server.cmd" (
    call "capstone-design\start-server.cmd"
    exit /b
)

rem Prefer the project's dependencies when they are available.
if exist "%~dp0.deps\fastapi\__init__.py" set "PYTHONPATH=%~dp0.deps;%PYTHONPATH%"

echo CredOc Page 4: http://127.0.0.1:8000/page4/
echo Previous version: http://127.0.0.1:8000/index.html
echo Keep this window open while using the site. Press Ctrl+C to stop.
python -m uvicorn server.main:app --host 127.0.0.1 --port 8000
if errorlevel 1 pause
