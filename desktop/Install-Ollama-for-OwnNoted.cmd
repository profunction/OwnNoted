@echo off
setlocal
set "OLLAMA_HOST=127.0.0.1:11434"
set "OWNNOTED_MODEL=qwen2.5:3b"
echo OwnNoted local AI setup
echo This installs Ollama if needed and downloads the %OWNNOTED_MODEL% model.
echo A network connection is needed for the first download.
echo.

call :findOllama
if defined OWNNOTED_OLLAMA goto runOllama

where winget >nul 2>&1
if errorlevel 1 goto installManually
echo Installing the official Ollama package with Windows Package Manager...
call winget install --exact --id Ollama.Ollama --source winget --accept-source-agreements --accept-package-agreements
call :findOllama
if not defined OWNNOTED_OLLAMA goto installManually

:runOllama
call "%OWNNOTED_OLLAMA%" list >nul 2>&1
if not errorlevel 1 goto downloadModel
echo Starting the local Ollama service...
start "OwnNoted - Ollama local service" /min "%OWNNOTED_OLLAMA%" serve
for /L %%I in (1,1,30) do (
  call "%OWNNOTED_OLLAMA%" list >nul 2>&1
  if not errorlevel 1 goto downloadModel
  ping -n 2 127.0.0.1 >nul
)
echo Could not connect to Ollama. Start Ollama from the Start menu and rerun this file.
goto failure

:downloadModel
echo Downloading %OWNNOTED_MODEL%. Please leave this window open.
call "%OWNNOTED_OLLAMA%" pull "%OWNNOTED_MODEL%"
if errorlevel 1 (
  echo Model download failed. Check your internet connection and disk space, then rerun this file.
  goto failure
)
echo.
echo Setup complete. In OwnNoted, open AI Goal Advice, then Get local advice.
if not "%~1"=="--no-pause" pause
exit /b 0

:installManually
echo Automatic installation could not find Ollama. Install it from the official page, then rerun this file.
start "" "https://ollama.com/download/windows"
goto failure

:failure
if not "%~1"=="--no-pause" pause
exit /b 1

:findOllama
set "OWNNOTED_OLLAMA="
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" set "OWNNOTED_OLLAMA=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
if not defined OWNNOTED_OLLAMA if exist "%ProgramFiles%\Ollama\ollama.exe" set "OWNNOTED_OLLAMA=%ProgramFiles%\Ollama\ollama.exe"
if not defined OWNNOTED_OLLAMA for /f "delims=" %%I in ('where ollama 2^>nul') do if not defined OWNNOTED_OLLAMA set "OWNNOTED_OLLAMA=%%I"
exit /b 0
