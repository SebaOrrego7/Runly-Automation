# Avisos de terceros

Runly es de Sebastián Orrego (ver `LICENSE`). Usa componentes de terceros, que se rigen por sus propias licencias.
Todas permiten usarlos gratis, también en una empresa.

## Se distribuyen con Runly

Los textos completos están en `licencias/`.

| Componente | Licencia | Dónde aparece |
|---|---|---|
| Lucide (iconos) | ISC | `dist/web/iconos`, `.claude-plugin/icon.png` y los iconos del PDF en `plantilla/src/resources/img` |
| Geist y Geist Mono (fuentes) | SIL OFL 1.1 | `dist/web/fuentes` y dentro de los informes que generas |
| Funnel Display (fuente) | SIL OFL 1.1 | `dist/web/fuentes` |

`dist/runly.cjs` no incluye código de terceros.

## Se instalan o descargan en tu equipo (no se redistribuyen)

| Componente | Licencia | Cuándo |
|---|---|---|
| Playwright y @playwright/test | Apache-2.0 | `npm install` en tu proyecto |
| playwright-bdd, PDFKit, tsx | MIT | `npm install` en tu proyecto |
| Allure | Apache-2.0 | `npm install` en tu proyecto |
| TypeScript | Apache-2.0 | `npm install` en tu proyecto |
| sharp (libvips) | Apache-2.0 (libvips: LGPL-3.0-or-later, enlazada como biblioteca aparte) | `npm install` en tu proyecto |
| @playwright/mcp | Apache-2.0 | con `npx`, en las órdenes de Runly dentro del chat de Claude Code |

## Marcas

Claude y Claude Code son de Anthropic. Playwright es de Microsoft. Allure es de Qameta Software. Cucumber y Gherkin
son de sus titulares. Runly no es un producto de ninguna de esas empresas ni está respaldado por ellas.

La oficina pixel-art, el logo, los iconos propios y los textos de Runly son originales.
