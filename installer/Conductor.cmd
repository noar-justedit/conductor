@echo off
REM Starts Conductor (installed copy). This window is the app running:
REM close it to stop the app. Add --simulate to try it without OBS.
title Conductor
"%~dp0Conductor.exe" "%~dp0app\src\main.js" %*
if errorlevel 1 pause
