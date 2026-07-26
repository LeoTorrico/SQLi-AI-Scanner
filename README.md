# Monografía — Ciberseguridad: Automatización de pruebas de SQL Injection con IA

Repositorio del Diplomado en Ciberseguridad (UMSS, 2026). Contiene la monografía académica
y el prototipo desarrollado como parte de la investigación.

**Título:** Desarrollo de un prototipo para la automatización de pruebas de SQL Injection y
la interpretación de resultados mediante inteligencia artificial: estudio de caso en una API
REST de un sistema de control de asistencia.

**Autor:** Leonardo Torrico

## Contenido del repositorio

- [`monografia/`](./monografia) — documento final de la monografía (Word y PDF).
- [`sqli-ai-scanner/`](./sqli-ai-scanner) — prototipo: backend (NestJS) + frontend (React)
  que orquesta **sqlmap** y **ghauri**, e interpreta los resultados con IA (DeepSeek). Ver
  el [README del prototipo](./sqli-ai-scanner/README.md) para instalación y uso.

## Objetivos de la investigación

- **OE1:** Fundamentar teóricamente los conceptos concernientes a la investigación.
- **OE2:** Implementar la automatización de pruebas de SQL Injection y la interpretación de
  resultados mediante inteligencia artificial.
- **OE3:** Realizar pruebas de efectividad de la automatización.

## Licencia

El código del prototipo (`sqli-ai-scanner/`) se distribuye bajo licencia MIT — ver
[`sqli-ai-scanner/LICENSE`](./sqli-ai-scanner/LICENSE). El documento de la monografía es
un trabajo académico y todos los derechos quedan reservados a su autor.
