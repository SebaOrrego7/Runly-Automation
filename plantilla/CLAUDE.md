# Convenciones del proyecto

Automatización de pruebas con Playwright Test + playwright-bdd (Gherkin) en TypeScript.

## Estructura de `src/`

    features/<requerimiento>/<modulo>/   escenarios
    steps/<requerimiento>/<modulo>/   pasos
    pages/<requerimiento>/<modulo>/   pantallas, mensajes y reglas
    pages/               BasePage y verificaciones
    steps/comunes/       pasos genéricos para escribir escenarios sin programar
    support/             motor.ts (navegador, evidencia; del motor), fixtures.ts (páginas del proyecto), preparación
    evidencia/           PDF, Allure y reporters propios
    utilidades/          navegador, conexión, xlsx
    scripts/             comandos de npm
    config/              lectura de la configuración
    resources/           propiedades e imágenes

`playwright.config.ts` define navegador, tiempos, reporters y dónde están features y steps.
`.features-gen/` lo genera `bddgen` desde los `.feature`: no se edita ni se versiona.

## Motor y código propio

Los archivos de `src/pages/BasePage.ts`, `src/pages/verificaciones.ts`, `src/evidencia`, `src/utilidades`, `src/config`,
`src/scripts` y `src/support/motor.ts` son el motor: no se editan. Lo propio va en features, steps, pages/<requerimiento>,
fixtures.ts y resources.

## Capas: features → steps → pages

- `src/features/<requerimiento>/<modulo>/`: escenarios en Gherkin, en español, con los tags del caso,
  del módulo y del requerimiento (`@CP001 @Consultas @R100`).
- Los steps de todos los requerimientos se cargan juntos: si un paso o una página ya existe en otro,
  se reutiliza desde su carpeta en vez de copiarlo.
- Cada requerimiento tiene su carpeta en `planillas/<requerimiento>/` y su avance en
  `avance/<requerimiento>.md`.
- `src/steps/<requerimiento>/<modulo>/`: cada paso importa `Given`, `When`, `Then` de
  `src/support/fixtures.ts`, recibe las páginas como fixtures (`async ({ loginPage }) => …`) y delega en
  ellas; sin localizadores ni lógica.
- `src/pages/<requerimiento>/<modulo>/`: `<Modulo>Page.ts` (localizadores, acciones y verificaciones) y
  `<Modulo>Mensajes.ts` (textos de la evidencia). Cada página nueva se registra como fixture en
  `src/support/fixtures.ts`.
- No existe la capa `actions`. Una clase de flujo aparte solo se justifica si un flujo cruza varias
  pantallas y se repite en varios pasos.

## Reglas

- Interactuar con `click`, `sendKeys`, `selectText`, etc. de `BasePage`: registran la evidencia.
  Un `locator.click()` directo no aparece en el PDF ni en Allure.
- Verificar con `validarVisible(mensaje, elemento, ...)`; si la condición no es solo de visibilidad,
  `validar(this.pdfReport, mensaje, condicion)`.
- Preferir `getByRole` y texto visible; `#id` cuando el elemento no tiene nombre accesible.
- Nombres descriptivos en español; sin variables de una letra.
- No agregar comentarios en el código ni en los `.feature` (salvo la línea `#npm test` del escenario).
- La configuración se lee con `get('clave')` de `src/config/config.ts`.
- `@NoAutomatizable` y `@DefectoConocido` omiten el escenario.

## Cómo trabajar con el usuario

Responder en español, con poco texto. Las descripciones de los comandos también van en español.

## Inicio

Si el usuario escribe `iniciar`, usar la skill `runly:iniciar`; si escribe `terminal`, la skill `runly:terminal`.

## Comandos

    /runly                           abre Runly (en Claude Code)
    npm run planilla                 lee el Excel de casos de `planillas/`
    npm run conexion                 revisa si el sistema abre (VPN, URL)
    npm run tsc                      revisa los tipos
    npm test -- --dry-run            genera los specs y lista los escenarios; falla si falta un paso
    npm test -- --tags "@R100"      ejecuta un requerimiento o módulo (requiere acceso al sistema)
    npm test -- --headless           todos los escenarios sin ventana
    npm run ui-playwright            modo UI oficial de Playwright (paso a paso, trazas)
    npm run reporte-playwright       abre el reporte HTML de Playwright

Por defecto se ejecuta con 1 worker; `--workers N` ejecuta en paralelo (el PDF por feature lo arma el
reporter, no se pisa). Si el sistema bloquea el navegador sin ventana (error 403), ejecutar
con ventana.

Al ejecutar, un escenario con pasos sin definir falla solo él; `--dry-run` exige todos los pasos.
Runly escribe en `src/features/` y `planillas/`; el estado de las ejecuciones queda en `target/ui/`.
Un paso "Falta automatizar" creado desde la UI se implementa como cualquier otro: step en `src/steps/`
que delega en su página.
