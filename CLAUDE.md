# Runly (extensión de Claude Code)

Este repositorio es el plugin. La plantilla que se copia al repositorio del usuario está en `plantilla/` y sus
convenciones en `plantilla/CLAUDE.md`.

- `src/ui/servidor` (Node) y `src/ui/web` (HTML, CSS y JS sin compilar): Runly.
- `plantilla/`: motor y archivos que se copian. `src/ui/servidor` reutiliza `plantilla/src/config` y `utilidades`.
- `dist/` se genera con `npm run construir` y se versiona: es lo que ejecuta el plugin. Reconstruir tras cambiar
  `src/ui` o `plantilla`.
- `npm run pruebas-base` y `npm run tsc` antes de dar algo por terminado.
- Responder en español, con poco texto. Sin comentarios en el código.
