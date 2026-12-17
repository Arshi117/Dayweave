@echo off
setlocal
rem This launcher lives in scripts\; the project root is its parent folder.
for %%I in ("%~dp0..") do set "DAYWEAVE_DIR=%%~fI\"
if not exist "%DAYWEAVE_DIR%node_modules\electron\dist\electron.exe" (
  echo Dayweave needs its installed dependencies. Run npm install in the Dayweave folder.
  pause
  exit /b 1
)
if not exist "%DAYWEAVE_DIR%out\main\index.js" (
  echo Dayweave needs a build. Run npm run build in the Dayweave folder.
  pause
  exit /b 1
)
start "" /D "%DAYWEAVE_DIR%" "%DAYWEAVE_DIR%node_modules\electron\dist\electron.exe" .
