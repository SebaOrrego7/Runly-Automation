---
name: runly
description: Use when the user types "runly" or /runly, or asks to open Runly or to start automating tests from a test plan in the current repository.
---

# Abrir Runly

El lanzador está en `${CLAUDE_SKILL_DIR}/../../dist/runly.cjs` (ruta del plugin). Corre todo desde la carpeta del repositorio del usuario.

1. Si la carpeta no tiene `playwright.config.ts`, copia la plantilla: `node "<lanzador>" --plantilla`. Después `npm install` y `npx playwright install chromium` si falta el navegador. Nunca pisa archivos que ya existan.
2. Abre Runly en segundo plano: `node "<lanzador>" --oculto`. Espera unos segundos y lee el puerto en `target/ui/servidor.json`; comprueba que `http://127.0.0.1:<puerto>/api/salud` responde. Dile al usuario la dirección `http://127.0.0.1:<puerto>` y que suba ahí el plan de pruebas (Excel).
3. Si algo falla (Node menor a 22, sin red para instalar), dilo en una línea con el motivo.

Responde en español, en pocas líneas.
