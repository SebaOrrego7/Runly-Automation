---
name: cerrar
description: Cierra Runly si está abierto.
effort: low
allowed-tools: Bash(node *)
---

# Cerrar Runly

Salida del lanzador (ya se ejecutó):

!`node "${CLAUDE_SKILL_DIR}/../../dist/runly.cjs" --cerrar 2>&1 || echo "No se pudo ejecutar Node."`

Responde en español con lo que dice la salida, en pocas líneas. Solo si alguno sigue abierto porque está automatizando, pregunta antes de cerrarlo y, con su sí, ejecuta `node "${CLAUDE_SKILL_DIR}/../../dist/runly.cjs" --cerrar --forzar`.
