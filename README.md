# Runly

Extensión de Claude Code que automatiza pruebas a partir de un plan de pruebas. Subes el Excel, Claude escribe y
corrige las pruebas, tú revisas los escenarios y la evidencia.

Necesitas Node.js 22 o superior, Google Chrome o Microsoft Edge, y Claude Code. El plugin pesa unos 3 MB; las
dependencias de las pruebas se instalan en tu proyecto.


## Instalar

Desde la terminal, con un comando:

    claude plugin install runly --marketplace SebaOrrego7/Runly-Automation

O dentro de Claude Code:

    /plugin marketplace add SebaOrrego7/Runly-Automation
    /plugin install runly@runly

Después, en la carpeta de tu repositorio, escribe `/runly`.

Runly se actualiza solo: al abrirlo revisa si hay una versión nueva en este repositorio y la instala.
Para desactivarlo, define la variable de entorno `RUNLY_SIN_ACTUALIZAR=1`. Para actualizar a mano: `/runly:actualizar`. Para cerrar Runly desde la terminal: `/runly:cerrar`.

Si tu empresa bloquea PowerShell, los comandos `claude plugin …` se pueden escribir en CMD o en Git Bash.


## Cómo se usa

1. **`/runly`.** Abre Runly en el navegador. Pregunta si el proyecto es nuevo o ya existe:
   - **Nuevo:** eliges la carpeta, crea la plantilla (Playwright + Gherkin, con PDF y reporte Allure) e instala lo necesario.
   - **Ya existe, con Playwright:** confirmas cómo está armado (se rellena solo) y Claude escribe igual, sin
     reescribir tu código. La evidencia es el reporte de Playwright.
   - **Ya existe, sin Playwright:** crea la plantilla en la carpeta `automatizacion`.
2. **Sube el Excel o un CSV.** Cualquier nombre sirve. Puedes agregar documentos de apoyo (manuales, datos, usuarios).
3. **Revisa columnas.** Confirma cuál es el ID, el nombre, los pasos y el resultado esperado, y las reglas que Claude
   debe cumplir.
4. **Escenarios.** Escribe los escenarios o pídele a Claude que los automatice. Claude explora el sistema y escribe
   el código (en un proyecto nuevo, hasta 6 casos juntos), cada prueba se ejecuta y, si falla, se corrige (hasta
   3 intentos). Si no puede seguir sin ti, te hace una pregunta corta con la captura.
5. **Revisa la evidencia.** PDF con las capturas de cada paso y reporte Allure.

Para usar Edge en un proyecto nuevo: **Ajustes → Navegador de las pruebas**. Si no hay Chrome, usa Edge solo.

Mientras trabaja ves una oficina con su agente, el código que escribe con una nota al lado de cada línea, y lo que
va gastando. Cada persona usa su propia cuenta de Claude.


## Comandos

| Comando | Qué hace |
|---|---|
| `/runly` o `/runly:iniciar` | Abre la interfaz en el navegador |
| `/runly:terminal` | Automatiza tu Excel en el chat, sin interfaz |
| `/runly:falla` | Explica por qué falló una prueba |
| `/runly:modulo` | Crea pruebas de un módulo nuevo |


## Cómo gasta menos

- Claude recorre el sistema con una herramienta propia que hace varios pasos en una sola llamada.
- Escribe juntos los casos nuevos y no lee el motor de la plantilla: recibe un resumen.
- Empieza con un modelo económico y sube a uno mejor solo si una prueba falla.
- Para explorar y escribir solo usa archivos y el navegador: no ejecuta comandos. Las pruebas las corre Runly.

## Qué instala en tu repositorio

En un proyecto nuevo: `playwright.config.ts`, `tsconfig.json`, la carpeta `src` (motor, páginas, evidencia) y
`planillas`. En uno que ya existe: `runly.json`, `planillas` y las pruebas que Claude escriba. Si Claude borra o
cambia una línea que ya estaba, Runly la restaura.
Lo que Runly genera (resultados, capturas, estado) queda en `target/`, que se ignora en git.


## Dentro de esta carpeta

- `skills/`: `iniciar` (abre la interfaz), `terminal` (todo en el chat), `falla` y `modulo`
- `src/ui`: el servidor y las pantallas de Runly
- `plantilla/`: lo que se copia al repositorio del usuario
- `dist/`: el paquete listo (`npm run construir` lo vuelve a generar)

## Tus datos

Runly corre en tu equipo, solo atiende pedidos locales y no tiene un servidor propio que reciba tus datos.

**Claves:** se quedan en tu equipo, en `config.local.properties` o `.env.local`, que git ignora. Claude recibe su
nombre (`qa.clave`) y el navegador pone el valor. Si el Excel trae una columna "Clave" o un texto como
`Clave: …`, Runly la guarda y la cambia por el nombre antes de enviar nada.

**Lo demás sí viaja a Claude** con tu propia cuenta, igual que en la terminal: pasos de los casos, documentos, código
del proyecto y lo que se ve en las pantallas que recorre. Una clave escrita en una frase sin ese formato, dentro de un
PDF o una imagen, o en un archivo de datos que subas como documento, también la puede leer, y `/runly:terminal`
(en el chat) lee tu Excel tal cual. Para estar seguro, déjala en `config.local.properties`. Usa Runly solo contra sistemas que tengas permiso de probar.


## Autoría y licencia

© 2026 Sebastián Orrego. Gratis para usar; no se puede copiar, modificar ni redistribuir sin permiso (ver `LICENSE`).
Componentes de terceros en `AVISOS-DE-TERCEROS.md`.

Para desarrollar: `npm run preparar`, `npm run pruebas-base` (pruebas) y `npm run tsc` (tipos).
