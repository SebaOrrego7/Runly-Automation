---
name: iniciar
description: Abre la interfaz de Runly en el navegador.
effort: low
allowed-tools: Bash(node *)
---

# Abrir Runly

Salida del lanzador (ya se ejecutó):

!`node "${CLAUDE_SKILL_DIR}/../../dist/runly.cjs" --lanzar 2>&1 || echo "No se pudo ejecutar Node. Instala Node LTS (22 o superior) desde https://nodejs.org, abre una terminal nueva y escribe /runly."`

No ejecutes comandos ni leas archivos. Responde en español con una o dos líneas: la dirección que aparece en la salida, o el problema si no se abrió. Si abrió, que suba ahí su plan de pruebas.
