# SQLi-AI Scanner (prototipo)

Prototipo que provee una **capa de interfaz de usuario y orquestación** sobre las
herramientas de detección de inyección SQL **sqlmap** y **ghauri**, complementada con una
**capa de interpretación de resultados basada en inteligencia artificial** (Google Gemini).
El objetivo es que un desarrollador pueda evaluar su API frente a la inyección SQL sin usar
la consola, y recibir los resultados ya interpretados, clasificados y priorizados.

> Prototipo académico desarrollado como parte de la monografía del Diplomado en
> Ciberseguridad (UMSS, 2026). Úsese únicamente sobre sistemas para los que se cuente con
> autorización expresa.

## Arquitectura

- **Frontend (React):** interfaz para configurar el escaneo y visualizar resultados. *(en desarrollo)*
- **Backend (NestJS/Node):** orquesta los motores, normaliza resultados, consulta a Gemini y persiste.
- **Motores externos:** `sqlmap` y `ghauri` (deben estar instalados en el sistema).
- **Servicio de IA:** Google Gemini (opcional; hay un modo heurístico de respaldo sin API key).

El backend se organiza en los módulos: `scans` (gestión de escaneos), `engines`
(orquestación de motores + normalización) y `ai` (interpretación con Gemini).

## Requisitos

- Node.js 20+ y npm
- Python 3 con `sqlmap` y `ghauri` en el `PATH`
  - `pip install sqlmap`
  - `pip install git+https://github.com/r0oth3x49/ghauri.git`
- (Opcional) una API key de Google Gemini

## Backend — instalación y ejecución

```bash
cd backend
npm install
cp .env.example .env   # editar si se desea
npm run start:dev      # o: npm run build && npm run start:prod
```

El backend queda en `http://localhost:3001`.

### Variables de entorno (`.env`)

| Variable | Descripción | Por defecto |
| --- | --- | --- |
| `PORT` | Puerto del backend | `3001` |
| `GEMINI_API_KEY` | API key de Gemini. Si falta, se usa interpretación heurística. | (vacío) |
| `GEMINI_MODEL` | Modelo de Gemini | `gemini-1.5-flash` |
| `SQLMAP_CMD` | Comando de sqlmap | `sqlmap` |
| `GHAURI_CMD` | Comando de ghauri | `ghauri` |
| `ENGINE_TIMEOUT_MS` | Timeout por motor | `120000` |
| `FRONTEND_URL` | Origen permitido para CORS | `*` |

## API REST del backend

| Método y ruta | Descripción |
| --- | --- |
| `GET /health` | Estado del servicio |
| `POST /scans` | Crea y lanza un escaneo (procesamiento asíncrono) |
| `GET /scans` | Lista los escaneos |
| `GET /scans/:id` | Devuelve un escaneo y sus resultados interpretados |

### Ejemplo: crear un escaneo

```bash
curl -X POST http://localhost:3001/scans \
  -H "Content-Type: application/json" \
  -d '{
    "name": "prueba",
    "engine": "sqlmap",              // "sqlmap" | "ghauri" | "both" | "mock"
    "authHeader": "Authorization: Bearer <token>",   // opcional
    "targets": [
      { "url": "http://127.0.0.1:8000/product?id=1", "method": "GET" }
    ]
  }'
```

El campo `engine: "mock"` permite probar el flujo completo sin ejecutar los motores reales.

### Modelo de resultado (por hallazgo)

Cada hallazgo interpretado incluye: `engine`, `url`, `method`, `parameter`, `injectable`,
`techniques`, `dbms`, y la interpretación de la IA: `isVulnerable`, `isFalsePositive`,
`confidence`, `severity`, `cvssScore`, `explanation`, `recommendation`, `interpretedBy`.

## Frontend — instalación y ejecución

```bash
cd frontend
npm install
npm run dev        # servidor de desarrollo (Vite), por defecto http://localhost:5173
# o para producción:
npm run build && npm run preview
```

La interfaz permite configurar el objetivo (URL, método, cabecera de autenticación),
elegir el motor (`mock`, `sqlmap`, `ghauri` o ambos), lanzar el escaneo y visualizar los
resultados interpretados y priorizados por severidad, además de un historial de escaneos.
El campo "Backend" (arriba a la derecha) apunta al backend (por defecto `http://localhost:3001`).

## Objetivo de prueba local

En `tools/vuln-target/app.py` se incluye una API mínima **deliberadamente vulnerable**
(solo para pruebas locales del prototipo). Para levantarla:

```bash
pip install flask
python3 tools/vuln-target/app.py   # queda en http://127.0.0.1:8000/product?id=1
```

## Nota de validación

Durante las pruebas se observó que, sobre el mismo objetivo, **sqlmap** confirmó la
inyección mientras que **ghauri** no la confirmó (marcando payloads como falsos positivos).
Esto ilustra el valor de orquestar más de un motor y de incorporar una capa de
interpretación: distintos motores pueden diferir sobre el mismo endpoint.

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Ver [LICENSE](./LICENSE) para más detalles.
