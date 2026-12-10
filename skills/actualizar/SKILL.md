---
name: actualizar
description: Actualiza Runly a la última versión.
effort: low
allowed-tools: Bash(node *)
---

# Actualizar Runly

Salida del lanzador (ya se ejecutó):

!`node "${CLAUDE_SKILL_DIR}/../../dist/runly.cjs" --actualizar 2>&1 || echo "No se pudo ejecutar Node."`

No ejecutes comandos. Responde en español con lo que dice la salida, en pocas líneas. Si se actualizó, que escriba `/reload-plugins` y, si Runly estaba abierto, `/runly:cerrar` y `/runly`.
