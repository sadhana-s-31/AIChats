# Launch the local Kyutai Pocket TTS FastAPI server on http://127.0.0.1:8005
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$VenvPython = Join-Path $ProjectRoot "tts_server\.venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Virtual environment not found at $VenvPython. Create tts_server\.venv first."
    exit 1
}

Push-Location $ProjectRoot
try {
    Write-Host "Starting Kyutai Pocket TTS server at http://127.0.0.1:8005 ..." -ForegroundColor Cyan
    & $VenvPython -m uvicorn tts_server.server:app --host 127.0.0.1 --port 8005
}
finally {
    Pop-Location
}
