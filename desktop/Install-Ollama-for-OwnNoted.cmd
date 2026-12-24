@echo off
setlocal
set "OLLAMA_HOST=127.0.0.1:11434"
set "OWNNOTED_MODEL=qwen2.5:3b"
set "OLLAMA_VERSION=0.32.15"
set "OLLAMA_SHA256=bb49a9366dacf07e3fc94e87869d1a0ad5df3a8cbd9ee54503d4b6b1c0843cb0"
echo OwnNoted local AI setup
echo This installs Ollama if needed and downloads the %OWNNOTED_MODEL% model.
echo A network connection is needed for the first download.
echo.

call :findOllama
if defined OWNNOTED_OLLAMA goto runOllama

echo Downloading Ollama %OLLAMA_VERSION% from its official GitHub release, about 1.5 GB...
set "OLLAMA_SETUP=%TEMP%\OllamaSetup-%OLLAMA_VERSION%.exe"
curl.exe -fL --retry 3 -o "%OLLAMA_SETUP%" "https://github.com/ollama/ollama/releases/download/v%OLLAMA_VERSION%/OllamaSetup.exe"
if errorlevel 1 goto installManually
certutil -hashfile "%OLLAMA_SETUP%" SHA256 | findstr /i /x "%OLLAMA_SHA256%" >nul
if errorlevel 1 (
  echo The download did not match the published checksum, so it was not installed.
  del "%OLLAMA_SETUP%"
  goto failure
)
start "" /wait "%OLLAMA_SETUP%" /SILENT
del "%OLLAMA_SETUP%"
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
echo Ollama could not be installed automatically. Install it from the official page, then rerun this file.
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
