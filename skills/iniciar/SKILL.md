---
name: iniciar
description: Abre la interfaz de Runly en el navegador.
---

# Abrir Runly

El lanzador está en `${CLAUDE_SKILL_DIR}/../../dist/runly.cjs` (ruta del plugin). Corre todo desde la carpeta del repositorio del usuario.

0. Comprueba `node --version` (Runly necesita Node 22 o superior). Si falta o es más viejo, no sigas: dile que instale Node LTS desde https://nodejs.org (Windows: `winget install OpenJS.NodeJS.LTS`; Mac: `brew install node`), que cierre y vuelva a abrir la terminal y escriba `/runly`. Instálalo tú solo si te lo pide.
1. No copies ni instales nada antes: Runly pregunta en pantalla si el proyecto es nuevo o ya existe. Si `runly.json` tiene `"tipo": "subcarpeta"`, haz los pasos siguientes desde la carpeta `automatizacion`.
2. Abre Runly en segundo plano: `node "<lanzador>" --oculto`. Runly se actualiza solo al abrirse: si la salida dice `Actualizando Runly`, espera hasta 2 minutos. Espera unos segundos y lee el puerto en `target/ui/servidor.json`; comprueba que `http://127.0.0.1:<puerto>/api/salud` responde. Dile al usuario la dirección `http://127.0.0.1:<puerto>` y que responda ahí sobre su proyecto y suba el plan de pruebas (Excel).
3. Si algo falla (sin red para instalar, falta Google Chrome), dilo en una línea con el motivo.

Responde en español, en pocas líneas.
