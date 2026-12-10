@echo off
chcp 65001 >nul
echo Starting Celestial Bloom 3D Gift Website at http://localhost:8123 ...
start "" "http://localhost:8123"
python -m http.server 8123
