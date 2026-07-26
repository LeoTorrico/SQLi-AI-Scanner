@echo off
REM Instalador de motores (sqlmap + ghauri) para SQLi-AI Scanner.
REM Doble clic para ejecutar. Requiere Python 3 instalado.
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 "%~dp0tools\install_engines.py"
    goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
    python "%~dp0tools\install_engines.py"
    goto :end
)

echo.
echo No se encontro Python 3 en el sistema.
echo Instalalo desde https://www.python.org/downloads/ (marca "Add Python to PATH")
echo y vuelve a ejecutar este archivo.

:end
echo.
pause
