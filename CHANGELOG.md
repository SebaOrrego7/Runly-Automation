# Cambios

## v0.2.35

- Rediseño visual: columna lateral con los cinco pasos (Excel, Columnas, Crear, Ejecutar, Documentar), tema claro por defecto, acento violeta, títulos en Bricolage Grotesque y sin el zoom de 0,84.
- Tarjetas redondeadas, botones en píldora, navegador de Claude en panel oscuro y «Habla con Claude» como tarjeta de acento.
- Los tokens se muestran en formato corto (38,2k, 1,2M) y el total de la última corrida aparece en la columna lateral.
- Proyectos nuevos: features en src/features/<módulo>/<ID>/<ID>.feature, steps propios por caso y compartidos por tema, páginas por pantalla con locators prefijados. Los proyectos con el orden anterior lo conservan; en repos existentes Claude copia el orden y los nombres del equipo.
- Conversación continua por caso: cada comentario sigue la sesión anterior de Claude y el resultado de la prueba queda en el hilo.
- La dirección de la página aparece en el navegador de Crear.

## v0.2.34

- Sin asistente, los botones de crear abren el editor manual del caso y «Revisa columnas» sigue a Crear.
- Cerrar el diálogo de cómo trabajar ya no avanza.
- Cambiar de cuenta abre el inicio de sesión en una ventana privada, para elegir otra cuenta aunque el navegador ya tenga una.

## v0.2.33

- Menos gasto y tokens al automatizar proyectos nuevos: los casos se escriben y se ejecutan juntos, el primer intento usa poco razonamiento y la memoria de Claude se guarda 5 minutos.
- Escribe con Sonnet desde el primer intento y sube a Opus solo en el tercero.
- Botón Capturar en Crear, con un editor para anotar la imagen.
- Al pasar el cursor por el gasto se ven las cuotas de Claude.
- En Documentación, el HTML es el reporte Allure.
- Revisa columnas muestra las reglas para Claude y la cuenta conectada.
- La vista de proyecto nuevo ofrece subir un Excel o cambiar de proyecto.

## v0.2.32

- Rediseño visual: tres niveles de superficie en vez de bordes, colores de estado más claros y acento naranja solo en la acción principal y el paso actual.
- Barra de pasos con círculos unidos por una línea; los 5 pasos y sus textos no cambian.
- Inicio en dos columnas: zona de carga con botón Elegir archivo, qué obtienes con miniaturas, planes con barra de avance y ayudas en lista.
- Los links secundarios ya no van en color de acento y el texto base sube a 15 px.
- Al cambiar de pantalla hay una transición suave.

## v0.2.31

- La barra de pasos tiene un indicador que se desliza al cambiar de paso.
- Los diálogos aparecen y se cierran con una transición suave.
- El contador "N de M" de Ejecutar se anima al cambiar.
- Las tarjetas de Documentación y la zona de carga responden al cursor sin moverse de lugar.
- Todo respeta la opción de movimiento reducido.

## v0.2.30

- Crear: el chat pasa a una tarjeta "Habla con Claude" arriba de la columna derecha, que ahora es más ancha; se quita la etiqueta "Aprendiendo" y el texto "Gasta tokens".
- Ejecutar: casillas redondas con visto y filtros en forma de píldora.
- Documentación: la oficina animada reacciona al armar y descargar documentos.
- Más movimiento: las vistas entran con un deslizamiento suave y las tarjetas de Documentación responden al cursor.

## v0.2.29

- La animación grande ya no sale cortada.
- Al tocar un objeto de la animación, el texto sale en el espacio del navegador y no aplasta la escena.
- El navegador toma la proporción de la imagen y no deja un hueco debajo.
- Ejecutar: selector Todos, Ninguno o Solo fallidos para elegir qué correr sin marcar uno por uno.
- La pista de un caso se guardaba pero no volvía al recargar en proyectos con la plantilla; ahora vuelve, y solo se acepta para casos del plan.
- Al revisar columnas, los nombres largos ya no sacan el número de pasos de la tarjeta.
- Ejecutar: las casillas de casos sin prueba se ven apagadas y un plan que no existe lo dice en vez de mostrar una pantalla vacía.

## v0.2.28

- Los divisores de columna se pueden arrastrar con el dedo: zona más ancha y se sueltan solos si se interrumpe el gesto.
- El naranja de Runly queda definido en un solo lugar.

## v0.2.27

- Ejecutar: casillas de 24 px y la tecla / lleva al buscador.
- Editor sin jerga ("Escribir una prueba nueva") y Crear no muestra pestañas de código vacías.

## v0.2.26

- En Crear, el gasto de tokens queda siempre visible al pie de la columna derecha.
- Enviar dos veces seguidas ya no duplica la pista.
- Si una pantalla no abre, se puede reintentar; el aviso de Runly apagado indica /runly.
- Los nombres muy largos ya no se cortan.
- En Crear, la pista va después de elegir el caso y la tarjeta ya no repite el nombre que se ve al centro.

## v0.2.25

- El color de Runly es naranja también en casillas, selección e íconos (antes se veía rojo, como un error).
- En Crear, sin código todavía, el panel central muestra lo que dice el Excel; cuando todos pasan, lo avisa con un enlace a la evidencia.
- Títulos más claros y animaciones cortas solo al cambiar algo.
- Al elegir un caso en Crear, su nombre viaja de la lista al panel central.
- El editor pregunta antes de salir con cambios sin guardar y ya no tiene botón Ejecutar: se ejecuta en el paso 4.
- Ejecutar no deja correr casos con pasos por automatizar.
- En Crear se ve qué hará el chat, el modo "Con Claude" se puede cancelar y cada caso muestra un ícono de estado.
- Texto legible sobre el color principal y en la animación; en pantallas chicas el chat y los casos van arriba.

## v0.2.24

- Actualizar reintenta si la descarga falla por un bloqueo pasajero y, si no puede, dice por qué.

## v0.2.23

- Editar un caso pregunta cómo: a mano, o con Claude escribiendo en el chat qué cambiar.
- El editor tiene "Volver a Crear".
- En Crear, el gasto queda alineado en la columna derecha, en el lugar de la bitácora.

## v0.2.22

- Crear solo crea: una vista con navegador y animación a la izquierda, código al medio y chat y casos a la derecha. Sin pestaña del caso ni botón Ejecutar.
- Sin una corrida en marcha, el chat guarda una pista para el caso elegido, o lo arregla si falló.

## v0.2.21

- Dos pasos separados: **Crear** (todo en una pantalla, sin saltar de vista) y **Ejecutar** (elegir casos y navegador, y volver a Crear solo para arreglar).
- En Crear: casos a la izquierda, navegador y código a la par, animación y chat abajo y el gasto flotante.
- La barra de arriba es más baja y queda alineada con el contenido.
- La pantalla de inicio es más compacta y cabe sin bajar.
- Las notas de "Aprendiendo" dicen para qué sirve cada cosa, una vez por archivo, sin repetir el código.

## v0.2.20

- Lo gastado en la corrida se ve como porcentaje de tu sesión en una barra, con los tokens abajo en chico. Se actualiza mientras Claude trabaja, no solo al final.
- "Dile algo a Claude" actúa al instante: lo interrumpe y retoma con tu indicación, también mientras se está probando.
- Se quita la lista "Qué puedes tocar" de la animación.
- La página tiene margen a los lados y todo se ve un poco más chico.
- Claves: se actualizan antes de cada turno, las de `.env` llegan a la prueba, una clave copiada a otro nombre guarda el valor y, si falta, Claude lo dice en vez de escribir el nombre.

## v0.2.19

- En "Usar navegador" funcionan las listas, fechas, horas, colores, sugerencias, archivos, ventanas de confirmación, pasar el mouse, doble clic, clic derecho, arrastrar, atajos y descargas.
- Esa ventana se ve nítida, toma el tamaño de la pantalla y tiene atrás, adelante, recargar, agrandar y Listo.
- Claude usa los campos que solo tienen un texto al lado, espera las listas que se llenan después y dice qué opciones hay.
- El navegador, el código y la columna lateral se pueden estirar arrastrando la separación. Doble clic vuelve al original.
- "Aprendiendo" explica también los archivos de textos y la presentación de las pantallas.
- El código que se está escribiendo ya no se marca con colores que parecen error.

## v0.2.18

- La instalación del plugin baja de unos 254 MB a 3 MB: ya no se instalan las herramientas de desarrollo.
- Se puede elegir Edge en Ajustes (proyectos nuevos). Si no hay Chrome, se usa Edge.
- Las claves escritas en el Excel, los documentos o tus respuestas se guardan solo en tu equipo: Claude recibe el nombre y el escenario no las repite.

## v0.2.17

- Automatizar gasta mucho menos: los casos nuevos se escriben juntos (hasta 6) y las correcciones empiezan con un contexto limpio.
- Claude recorre el sistema con una herramienta propia de Runly que hace varios pasos en una sola llamada y devuelve los localizadores, también en proyectos que ya existen y al arreglar un caso. Resuelve iframes, pestañas nuevas, descargas, cargas lentas y botones sin nombre.
- Más seguro: mientras escribe, Claude solo puede leer y editar archivos del proyecto y usar el navegador; ya no ejecuta comandos.
- Los pasos comunes usan el elemento visible cuando hay otro oculto con el mismo texto.
- Claude puede aceptar las ventanas de confirmación del sistema mientras lo recorre.
- El costo mostrado ya no suma dos veces lo de una sesión que se retoma.
- Informe PDF nuevo: portada con la tasa de aprobación, resumen por módulo con hallazgos y una ficha por caso, con las claves ocultas.
- Licencia aclarada: se puede usar en el trabajo y compartir el enlace del repositorio.

## v0.2.16

- El informe de un escenario con tabla de ejemplos trae la evidencia de todos los ejemplos, no solo del último.

## v0.2.15

- Subir un PDF o Word vuelve a funcionar.
- Un plan nuevo ya no muestra como suyas las pruebas de otro plan con los mismos IDs.
- Lee Excel en inglés, sin referencias de celda o con prefijos, CSV Unicode e IDs repetidos.
- Mientras automatiza se ven las fases y los pasos del caso en vez de una pantalla en blanco.
- El código se puede editar y guardar desde la vista en vivo.
- Pregunta menos por claves que ya están en la nota o en los documentos.
- Menos botones repetidos, acciones siempre a la vista y listas alineadas.
- Un paso sin código se explica en español.
- Sin la tarjeta de "siguiente paso": las acciones son botones de la cabecera.
- La vista en vivo cabe en una pantalla y al terminar muestra los archivos completos.
- PDF y Word (.docx) con portada, resumen y capturas; HTML entrega el reporte Allure 2.
- El informe trae veredicto, porcentaje, ambiente, duración, motivo de cada falla y espacio para firmar.
- En proyectos existentes el informe incluye la pantalla al terminar.
- "Mi formato" muestra las capturas y la evidencia de cada caso se conserva entre ejecuciones.
- Pasos genéricos incluidos (abrir, escribir, clic, elegir, comprobar): menos código nuevo y menos tokens.
- Claude recibe un mapa de pasos y páginas, y deja de recorrer todo el proyecto.
- A mano: las contraseñas van a `.env.local`, no al código, y las pruebas sin Gherkin ya se ejecutan.
- Sin asistente, en un proyecto existente ya se puede pasar a los casos.
- "Abrir otra carpeta" abre proyectos que ya existen.
- Un TypeScript con error de sintaxis avisa antes de guardarse.
- Un documento dañado o vacío no borra los casos; los documentos de apoyo se pueden quitar.
- Lo que Runly guarda en `target/` se ignora solo en git.
- `runly --help` y `--version` ya no abren el servidor.
- Se sugiere el módulo y las preferencias valen para todas las ventanas.
- Arreglos en la vista en vivo, nombres de trazas, pantallas angostas y textos.

## v0.2.14

- Claude lee los Word y Excel de apoyo aunque estén en carpetas, puede subir archivos y aceptar confirmaciones.
- Pregunta menos: mira primero las pruebas que ya pasan y limpia los datos que dejó una ejecución anterior.
- Si un caso falla, sigue con los demás.
- Un Excel dañado o vacío se rechaza sin pisar el plan.
- La copia del Excel con claves no se sirve por la web y se borra al terminar.
- Ruta de la carpeta, tarjeta del plan y botones mejor alineados.
- `/runly:actualizar` funciona aunque PowerShell esté bloqueado.
- `/runly:cerrar` al forzar detiene el trabajo y cierra de verdad.
- El lanzador ya no corta de golpe cuando Runly está automatizando.
- La pantalla de columnas siempre pide la dirección del sistema si falta, y siempre ofrece automatizar con Claude.
- La clave no queda escrita en el código: se revisa antes de probar y los archivos con claves no se muestran.
- Claude deja los datos como estaban después de explorar.
- La pantalla final muestra el último paso y el código queda a la vista.
- Los pasos nuevos se automatizan desde la interfaz, sin ir a la terminal.

## v0.2.13

- Claude usa las claves configuradas y los datos de todo el Excel en vez de pedirlos, sin ver los valores guardados.
- El código del caso y el navegador se ven al arreglar un caso y al ejecutar en proyectos existentes.
- `/runly` y `/runly:cerrar` responden mucho más rápido: el lanzador hace todo en un solo paso.

## v0.2.12

- Si un caso falla, un chat para decirle a Claude cómo arreglarlo: lo hace en el sistema o en el código, lo ves en vivo y vuelve a probar.

## v0.2.11

- Cómo actualizar si PowerShell está bloqueado.

## v0.2.10

- Comando `/runly:cerrar` para cerrar Runly desde la terminal.

## v0.2.9

- Runly se actualiza solo al abrirse, y se agrega el comando `/runly:actualizar`.
- La pantalla inicial muestra la carpeta en la que estás, y se puede abrir otra desde «Tu proyecto».

## v0.2.8

- Avisos cuando Claude pregunta, se pausa o termina y no estás mirando la pestaña.
- Descarga los resultados del plan en un CSV.
- Al subir de nuevo un plan se ve qué casos son nuevos, cambiaron o se eliminaron.
- Sin columna de ID, cada caso conserva su número aunque reordenes las filas.
- El tema Noche es el predeterminado.

## v0.2.7

- El plan de pruebas también puede ser un CSV, sin gastar tokens.
- Vista previa de los casos al elegir las columnas; sin casos no se avanza.
- La columna de ID es opcional: Runly numera CP001, CP002…
- Si la tabla es muy distinta, puedes pedir que la lea Claude.

## v0.2.6

- Reglas para Claude en "Revisa columnas": las de la base y las tuyas. Si usa XPath o esperas fijas, lo corrige antes de ejecutar.
- Pestañas para volver a la vista en vivo sin perderla.
- Para un proyecto nuevo eliges la carpeta desde Runly.
- Controles de automatización junto a los casos, un solo "Usar navegador" y mejor vista en pantallas chicas.
- Tres escenarios, vista grande de la animación y dos juegos en la tele mientras esperas.
- Los errores del navegador salen en una frase corta.
- Se quitó "Revisar antes".

## v0.2.5

- "Cerrar Runly" en Ajustes.
- Abierto en tu carpeta de usuario, Escritorio o Documentos ya no recorre tus archivos (era lento).
- "Es nuevo" también sirve en una carpeta con cosas: crea una carpeta nueva con el nombre que elijas.
- La pestaña muestra el nombre de la carpeta, para distinguir varios Runly abiertos.

## v0.2.4

- Basurero en cada caso que quedó a medias: lo borra cuando quieras, con confirmación y copia de respaldo, sin gastar tokens.

## v0.2.3

- Cambiar de cuenta de Claude desde Ajustes, e iniciar sesión sin que se abra una terminal.
- Antes de crear un proyecto o automatizar revisa Node, npm y Google Chrome, y dice qué instalar.
- Si faltan dependencias o el navegador de Playwright, Runly los instala solo; Claude pregunta únicamente por lo que solo tú tienes.
- "Gastado en esta corrida" descuenta lo que usas de Claude en otros proyectos mientras automatiza.
- "Usar navegador": puedes hacer clic y escribir en el navegador de Claude (iniciar sesión, códigos, ventanas que traban), sin gastar tokens.
- Apariencia "Terminal" (fondo negro, letra monoespaciada, naranjo por defecto y color a elección) en lugar de "Sistema".
- Monedas de Runly: una sola billetera para todos tus proyectos; se ganan al saludarlo (cada día en cada proyecto) y por cada caso que quede listo.

## v0.2.2

- Comandos más cortos: `/runly` o `/runly:iniciar` abre la interfaz, `/runly:terminal` trabaja en el chat, `/runly:falla` y `/runly:modulo`.

## v0.2.1

- El botón de conexión dice qué dirección probó, avisa si falta la URL y olvida el resultado a los 5 minutos.
- Los planes quitados se abren tocando el título o con "Ver quitados".

## v0.2.0

- Apariencia "Noche": fondo azul violeta con estrellas y luna.
- Repositorios existentes: casos y Claude en vivo quedan en una sola pantalla, con la oficina más grande.
- Los pasos de arriba se pueden pulsar: el 1 muestra el Excel en uso y el 2 permite agregar documentos de apoyo. La aplicación se ve al 90 % en pantallas de escritorio.
- Botón "Nuevo plan" arriba: vuelve a la elección del proyecto y de ahí a subir el Excel.
- "A mano" se arma en cuatro pasos (Feature, Steps, Page y Ejecutar), una cosa a la vez, e indica qué archivos se escriben en el repositorio al guardar.
- Al borrar lo que quedó a medias ya no se eliminan páginas que otro archivo sigue importando.
- Claude ya no deja capturas sueltas en la raíz del proyecto.
- A mano: puedes poner nombre a los archivos (por defecto, el del caso; los steps y la page siguen al del feature) y crear la page eligiendo acciones simples (clic, escribir, comprobar…), sin escribir código.
- La barra de sesión y semana se consulta al momento (cada minuto y al volver a la pestaña), sin gastar tokens.
- A mano: se quitó "Señalar en la página", que no funcionaba.
- El recorrido guiado ahora es una presentación animada de 4 pasos.
- Autoría y avisos de terceros al día, con la licencia de la fuente Funnel Display.
- Corregido: en ventanas angostas la pantalla de automatizar se encimaba.
- Menos tokens al automatizar: Claude recibe cómo leer las claves del proyecto, agrupa sus acciones y no pregunta por datos erróneos a propósito. Las consultas cortas usan un prompt propio, unas 6 veces más liviano.
- Más seguridad: la pantalla solo ejecuta sus scripts, el perfil del navegador no se sirve y Claude no puede editar la configuración del proyecto ni leer claves.
- Se quitó código sin uso (informe antiguo, panel de aprendizaje y estilos).

## v0.1.0

- Extensión de Claude Code: skills `/runly`, `/iniciar`, `/revisar-falla` y `/nuevo-modulo`, y el MCP de Playwright.
- Runly, la interfaz local: sube el plan de pruebas (Excel), revisa columnas, crea y edita escenarios, ejecuta
  y revisa la evidencia (PDF y Allure).
- Automatizar con Claude caso por caso, con la oficina del agente y el modo aprender con notas junto al código.
- Funciona en un repositorio sin `.mcp.json`, con vista en vivo, y detecta Claude instalado con npm.
- Repositorios que ya existen: cuestionario previo, mismas convenciones y protección del código existente.
- Sin asistente en un repositorio existente: arma cada prueba en pantalla con sus pasos y métodos, y guárdala o cópiala.
- Los repositorios con Cucumber se ejecutan por tags con su propio comando.
- Lee encabezados de dos filas, deja indicar la fila del primer caso y dar una pista a Claude por caso.
- Automatización: navegador arriba, avance y controles en una sola barra; el contador muestra solo la corrida actual y Claude no abre las clases base.
- Al tocar el logo se ofrece empezar uno nuevo; confirmaciones propias al centro y avisos breves en una esquina.
- La mascota de la oficina se llama Runly y responde al tocarla.
- Los casos cortos (hasta 10 pasos, con resultado esperado) empiezan con Haiku y suben a Sonnet si fallan.
- Proyecto existente: se separa lo opcional y se explica qué pasa al dejarlo vacío.
- Si faltan datos para un caso, Claude pregunta antes de explorar o escribir.
- Automatización: el código va justo bajo el navegador y del modo aprender queda solo el chat.
- Claude recibe ya leídos los archivos de ejemplo, para gastar menos turnos.
- Barras de cuota: sesión actual (5 horas) y semana (o mes), con lo que usó la corrida.
- Oficina: noche con vela, café, papeles que vuelan, fiesta y corazones.
- Runly gana una moneda al día por repositorio al saludarlo, y desbloquea accesorios, pelaje de oro (50) y multicolor (100).
- En planes por consumo (sin porcentajes), barra en dólares del mes con tope propio.
- Los tokens se actualizan mientras Claude trabaja.
- Al omitir o detener, pregunta si borrar lo que quedó a medias (con copia de respaldo); al relanzar, Claude sigue en esos archivos.
- "Revisar antes": busca credenciales, datos y conexión que faltan antes de automatizar (opcional).
- Documentación: evidencia en PDF, Word, Excel o HTML, con un formato Runly claro y con capturas, o copiando un ejemplo tuyo (queda en tu equipo).
- Las capturas que toma Claude ya no quedan en la raíz del proyecto.
- Logo de Runly en la barra y en la pestaña.
- Colores en degradado de dos tonos, a elegir en Ajustes; por defecto, el de Runly.
- Menos tokens: cada caso empieza una conversación nueva y recibe el mapa del proyecto.
- Las preguntas de Claude y los errores se dicen en una frase, con el detalle aparte.
- Al automatizar, código con glosario, navegador y archivos se ven sin pestañas.
- Casos y detalle lado a lado, con Ejecutar desde la lista.
- Se pueden quitar planes del historial sin borrar sus archivos; stepper nuevo.
- Armar a mano: guardar y ejecutar con resultado y captura, y señalar el elemento en la página.
- Cada plan ejecuta solo sus casos; una ejecución sin escenarios ya no cuenta como aprobada.
- Antes de automatizar se eligen los casos y se ve un costo estimado; aviso si falta el resultado esperado.
- Informe del plan para compartir; Excel y documentos se suben juntos, con una nota.
- Plantilla (Playwright + Gherkin, PDF y Allure) que se copia al repositorio solo si no tiene automatización.
