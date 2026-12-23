@echo off
REM Start the presentation's local server and open both windows.
cd /d "%~dp0.."
start "" http://localhost:8000/
start "" http://localhost:8000/presenter.html
node scripts\serve.js %*
