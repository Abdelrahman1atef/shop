@echo off
setlocal
cd /d "%~dp0"

call :checkPort
if not errorlevel 1 (
    call :checkApp
    if not errorlevel 1 (
        echo The dev server is already responding on port 5170. Opening the apps...
        goto open_apps
    )
    echo Port 5170 is in use, but it is not the expected app server.
    echo Close the other service, then run START_DEV.bat again.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo Node.js was not found. Install Node.js, then run START_DEV.bat again.
    pause
    exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
    echo npm was not found. Install Node.js with npm, then run START_DEV.bat again.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing npm dependencies...
    call npm install
    if errorlevel 1 (
        echo npm install failed. Fix the errors above, then run START_DEV.bat again.
        pause
        exit /b 1
    )
)

echo Starting the dev server in a separate window...
start "Shop dev server" /D "%~dp0" cmd /k "npm run dev"
echo Waiting up to 30 seconds for port 5170...
for /l %%i in (1,1,30) do (
    call :checkApp
    if not errorlevel 1 goto open_apps
    timeout /t 1 /nobreak >nul
)

echo The dev server did not respond on port 5170 within 30 seconds.
echo The server window stays open with the error output. Fix the issue there, then run START_DEV.bat again.
pause
exit /b 1

:open_apps
start "" "http://localhost:5170/"
start "" "http://localhost:5170/admin/"
start "" "http://localhost:5170/supplier/"
exit /b 0

:checkPort
powershell -NoProfile -Command "$client = New-Object Net.Sockets.TcpClient; try { $client.Connect('127.0.0.1', 5170); $client.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
exit /b

:checkApp
powershell -NoProfile -Command "try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5170/' -TimeoutSec 1; if ($response.StatusCode -eq 200 -and $response.Content -match '<title>Kelancare') { exit 0 } } catch {}; exit 1" >nul 2>&1
exit /b
