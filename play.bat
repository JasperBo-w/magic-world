@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:5550
node tools\serve.mjs dist 5550
