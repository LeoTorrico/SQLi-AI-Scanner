#!/usr/bin/env python3
"""
Instala/configura los motores de detección (sqlmap y ghauri) para el prototipo
SQLi-AI Scanner, y escribe backend/.env con las rutas correctas.

- sqlmap: se instala con pip (sin dependencias externas).
- ghauri: se descarga su código y se instalan sus dependencias con pip; se invoca
  mediante tools/ghauri_launcher.py.

Ejecutar (normalmente vía install-engines.bat):  python tools/install_engines.py
"""
import os
import sys
import subprocess
import urllib.request
import zipfile
import shutil
import sysconfig

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # carpeta del prototipo (sqli-ai-scanner)
BACKEND_ENV = os.path.join(ROOT, "backend", ".env")
GHAURI_SRC_DIR = os.path.join(HERE, "ghauri-src")
GHAURI_ZIP_URL = "https://github.com/r0oth3x49/ghauri/archive/refs/heads/main.zip"
PY = sys.executable


def run(cmd):
    print(f"  $ {' '.join(cmd)}")
    return subprocess.run(cmd).returncode


def pip_install(*pkgs):
    return run([PY, "-m", "pip", "install", "--upgrade", *pkgs])


def find_sqlmap():
    scripts = sysconfig.get_path("scripts")
    for name in ("sqlmap.exe", "sqlmap"):
        p = os.path.join(scripts, name)
        if os.path.isfile(p):
            return p
    return shutil.which("sqlmap")


def download_ghauri():
    os.makedirs(GHAURI_SRC_DIR, exist_ok=True)
    zip_path = os.path.join(GHAURI_SRC_DIR, "ghauri.zip")
    print(f"  Descargando ghauri desde {GHAURI_ZIP_URL} ...")
    urllib.request.urlretrieve(GHAURI_ZIP_URL, zip_path)
    with zipfile.ZipFile(zip_path) as z:
        z.extractall(GHAURI_SRC_DIR)
    os.remove(zip_path)
    for entry in os.listdir(GHAURI_SRC_DIR):
        full = os.path.join(GHAURI_SRC_DIR, entry)
        if os.path.isdir(full) and os.path.isdir(os.path.join(full, "ghauri")):
            return full
    return None


def write_env(values):
    existing = {}
    if os.path.isfile(BACKEND_ENV):
        with open(BACKEND_ENV, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    existing[k.strip()] = v
    existing.update(values)
    existing.setdefault("PORT", "3001")
    existing.setdefault("GEMINI_API_KEY", "")
    existing.setdefault("GEMINI_MODEL", "gemini-1.5-flash")
    existing.setdefault("ENGINE_TIMEOUT_MS", "120000")
    with open(BACKEND_ENV, "w", encoding="utf-8") as f:
        f.write("# Generado por install_engines.py\n")
        for k, v in existing.items():
            f.write(f"{k}={v}\n")
    print(f"  backend/.env actualizado: {BACKEND_ENV}")


def main():
    print("== Instalando motores de deteccion para SQLi-AI Scanner ==")
    print(f"Python: {PY}")

    print("\n[1/4] Instalando sqlmap (pip)...")
    pip_install("sqlmap")
    sqlmap = find_sqlmap()
    if not sqlmap:
        print("  ! No se encontro el ejecutable de sqlmap tras la instalacion.")
    else:
        print(f"  sqlmap: {sqlmap}")

    print("\n[2/4] Instalando dependencias de ghauri (pip)...")
    pip_install("tldextract", "colorama", "requests", "chardet", "ua_generator")

    print("\n[3/4] Descargando ghauri...")
    ghauri_root = None
    try:
        ghauri_root = download_ghauri()
        print(f"  ghauri: {ghauri_root}")
    except Exception as e:
        print(f"  ! No se pudo descargar ghauri: {e}")

    print("\n[4/4] Escribiendo configuracion (backend/.env)...")
    values = {"PYTHON_CMD": PY}
    if sqlmap:
        values["SQLMAP_CMD"] = sqlmap
    if ghauri_root:
        values["GHAURI_LAUNCHER"] = os.path.join(HERE, "ghauri_launcher.py")
    write_env(values)

    print("\n== Verificacion ==")
    if sqlmap:
        print("- sqlmap --version:")
        run([sqlmap, "--version"])
    if ghauri_root:
        print("- ghauri --version:")
        run([PY, os.path.join(HERE, "ghauri_launcher.py"), "--version"])

    print("\n== Listo ==")
    print("Ahora, en la carpeta backend:  npm run build  y luego  npm run start:prod")
    print("(o reinicia 'npm run start:dev' si ya lo tenias corriendo).")


if __name__ == "__main__":
    main()
