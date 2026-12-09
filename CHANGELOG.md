# Cambios

## v0.1.0

- Extensión de Claude Code: skills `/runly`, `/iniciar`, `/revisar-falla` y `/nuevo-modulo`, y el MCP de Playwright.
- Runly, la interfaz local: sube el plan de pruebas (Excel), revisa columnas, crea y edita escenarios, ejecuta
  y revisa la evidencia (PDF y Allure).
- Automatizar con Claude caso por caso, con la oficina del agente y el modo aprender con notas junto al código.
- Funciona en un repositorio sin `.mcp.json`, con vista en vivo, y detecta Claude instalado con npm.
- Plantilla (Playwright + Gherkin, PDF y Allure) que se copia al repositorio solo si no tiene automatización.
