@echo off
echo Starting ComplianceGraphRAG application...

:: Start Backend in a new CMD window
echo Launching Backend (FastAPI)...
start "ComplianceGraphRAG - Backend" cmd /k "cd /d %~dp0\backend && .\venv\Scripts\activate.bat && python -m uvicorn app.main:app --reload --port 8000"

:: Start Frontend in a new CMD window
echo Launching Frontend (Next.js)...
start "ComplianceGraphRAG - Frontend" cmd /k "cd /d %~dp0\frontend && npm run dev"

:: Open Browser
echo Opening web interface...
timeout /t 5 >nul
start http://localhost:3000

echo Both servers started! Keep the open terminal windows active.
pause
