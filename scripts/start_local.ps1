# Local Startup Script for Windows PowerShell (Civic Issue Intelligence)
Write-Host "Starting Civic Issue Intelligence Services..." -ForegroundColor Cyan

$root = Split-Path -Parent $PSScriptRoot

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ml'; python -m uvicorn src.api.main:app --host 127.0.0.1 --port 8001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; mvn spring-boot:run '-Dspring-boot.run.profiles=dev-h2'"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm.cmd run dev"

Write-Host "Services launching:" -ForegroundColor Green
Write-Host "  ML FastAPI : http://localhost:8001/docs"
Write-Host "  Backend API: http://localhost:8080/swagger-ui.html"
Write-Host "  Frontend UI: http://localhost:5173"
