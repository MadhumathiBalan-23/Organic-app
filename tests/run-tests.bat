@echo off
echo ===================================================
echo Running Mathira Organic Platform Automated Tests
echo ===================================================
cd /d "%~dp0"
node test-suite.js
pause
