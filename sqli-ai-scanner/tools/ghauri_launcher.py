"""
Lanzador portable de ghauri. Agrega al sys.path la copia de ghauri descargada por
install-engines.bat (en tools/ghauri-src/...) e invoca su función principal.
Se usa como:  python tools/ghauri_launcher.py -u <url> --batch ...
"""
import os
import sys
import glob

HERE = os.path.dirname(os.path.abspath(__file__))

# Buscar la raíz del paquete ghauri (carpeta que contiene el subdirectorio 'ghauri').
root = None
for candidate in glob.glob(os.path.join(HERE, "ghauri-src", "*")):
    if os.path.isdir(os.path.join(candidate, "ghauri")):
        root = candidate
        break

if not root:
    sys.stderr.write(
        "No se encontró la copia de ghauri en tools/ghauri-src. "
        "Ejecuta primero install-engines.bat.\n"
    )
    sys.exit(2)

sys.path.insert(0, root)

from ghauri.scripts.ghauri import main  # noqa: E402

sys.exit(main())
