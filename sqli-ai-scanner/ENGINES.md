# Instalación de los motores (sqlmap y ghauri)

El prototipo ejecuta **sqlmap** y **ghauri** como programas externos. Necesitás
**Python 3** instalado en tu sistema. Node/npm ya los usás para el backend/frontend.

## Windows (automático)

1. Instalá Python 3 desde https://www.python.org/downloads/ (marcá **"Add Python to PATH"**).
2. Doble clic en **`install-engines.bat`** (en la raíz del prototipo).
   - Instala sqlmap con pip.
   - Descarga ghauri y sus dependencias.
   - Escribe automáticamente `backend/.env` con las rutas correctas.
   - Verifica que ambos motores respondan `--version`.
3. En la carpeta `backend`, reconstruí y reiniciá:
   ```
   npm run build
   npm run start:prod
   ```

## Linux / macOS (manual)

```bash
pip install sqlmap
pip install tldextract colorama requests chardet ua_generator
# ghauri:
git clone https://github.com/r0oth3x49/ghauri.git tools/ghauri-src/ghauri-main
```

Luego en `backend/.env`:

```
SQLMAP_CMD=sqlmap
PYTHON_CMD=python3
GHAURI_LAUNCHER=/ruta/al/prototipo/tools/ghauri_launcher.py
```

## Verificación

Con los motores instalados y el backend reiniciado, un escaneo con motor `sqlmap`
o `ghauri` desde la interfaz debería ejecutar la herramienta real. Si algo falla,
probá primero con el motor `mock` (no requiere nada instalado) para confirmar que
la UI y el backend se comunican.

> Nota: usá los motores únicamente contra sistemas propios o de prueba, con autorización.
