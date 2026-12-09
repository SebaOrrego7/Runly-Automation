# Runly

Extensión de Claude Code que automatiza pruebas a partir de un plan de pruebas. Subes el Excel, Claude escribe y
corrige las pruebas, tú revisas los escenarios y la evidencia.

Necesitas Node.js 22 o superior, Google Chrome y Claude Code.


## Instalar

    /plugin marketplace add SebaOrrego7/Runly-Automation
    /plugin install runly@runly

Después, en la carpeta de tu repositorio, escribe `/runly`.


## Cómo se usa

1. **`/runly`.** Si el repositorio no tiene automatización, copia una plantilla (Playwright + Gherkin, con PDF y
   reporte Allure) e instala lo necesario. No pisa nada que ya exista. Después abre Runly en el navegador.
2. **Sube el Excel.** El requerimiento se toma del nombre del archivo (por ejemplo `R100_Casos.xlsx`).
3. **Revisa columnas.** Confirma cuál es el ID, el nombre, los pasos y el resultado esperado.
4. **Escenarios.** Escribe los escenarios o pídele a Claude que los automatice. Claude recorre los casos de uno
   en uno: explora el sistema, escribe el código, la prueba se ejecuta y, si falla, se corrige (hasta 3 intentos).
   Si no puede seguir sin ti, te hace una pregunta corta con la captura.
5. **Revisa la evidencia.** PDF con las capturas de cada paso y reporte Allure.

Mientras trabaja ves una oficina con su agente, el código que escribe con una nota al lado de cada línea, y lo que
va gastando. Cada persona usa su propia cuenta de Claude.


## Qué instala en tu repositorio

Solo si no tenía automatización: `playwright.config.ts`, `tsconfig.json`, la carpeta `src` (motor, páginas,
evidencia) y `planillas`. Si ya tenía `package.json`, solo se agregan los scripts y dependencias que falten.
Lo que Runly genera (resultados, capturas, estado) queda en `target/`, que se ignora en git.


## Dentro de esta carpeta

- `skills/`: `/runly`, `/iniciar`, `/revisar-falla`, `/nuevo-modulo`
- `src/ui`: el servidor y las pantallas de Runly
- `plantilla/`: lo que se copia al repositorio del usuario
- `dist/`: el paquete listo (`npm run construir` lo vuelve a generar)

Licencia: uso libre, sin copiar ni redistribuir (ver `LICENSE`).

Para desarrollar: `npm install`, `npm run pruebas-base` (pruebas) y `npm run tsc` (tipos).
