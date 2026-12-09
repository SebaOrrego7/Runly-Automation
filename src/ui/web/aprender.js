import { api, conCarga, esc, spinner } from './api.js';
import { conClaude } from './asistente.js';
import { icono, pintarIconos } from './iconos.js';

const CLAVE_VISTOS = 'conceptosVistos';

const CATEGORIAS = ['Lo básico', 'Programación', 'TypeScript', 'Gherkin', 'Cucumber', 'Playwright', 'Estructura del proyecto'];

export const CONCEPTOS = {
  automatizar: { titulo: '¿Qué es automatizar una prueba?', categoria: 'Lo básico', simple: 'Es escribir instrucciones para que el computador haga la prueba solo: abre el sistema, hace clic, escribe y revisa el resultado, igual que lo harías tú siguiendo el Excel.', mas: 'Una prueba automatizada se puede repetir cuantas veces quieras, de noche o en cada cambio del sistema, y deja evidencia (PDF y Allure) de cada paso.', ejemplo: 'Excel: "1. Ingresar con RUT 11.111.111-1"\nCódigo: await loginPage.ingresar("11111111-1");' },
  programa: { titulo: '¿Qué es programar?', categoria: 'Lo básico', simple: 'Programar es escribir una lista de instrucciones que el computador sigue en orden, de arriba hacia abajo. Cada línea hace una cosa pequeña.', mas: 'Las instrucciones se agrupan en funciones (recetas con nombre), los datos se guardan en variables (cajas con nombre) y con condiciones (if) el programa decide qué hacer.', ejemplo: 'const rut = "11111111-1";\nawait escribir(rut);\nawait presionar("Ingresar");' },
  typescript: { titulo: '¿Qué es TypeScript?', categoria: 'TypeScript', simple: 'Es el lenguaje en que se escriben los steps y las pages. Es JavaScript (el lenguaje de la web) con "tipos": te avisa antes de ejecutar si mezclaste un texto con un número.', mas: 'Los archivos terminan en <code>.ts</code>. <code>npm run tsc</code> revisa todo el proyecto y muestra los errores con la línea exacta. Tu editor (VS Code) también los subraya en rojo mientras escribes.', ejemplo: 'let monto: number = 250000;\nmonto = "mil"; // error: "mil" no es un número' },
  gherkin: { titulo: '¿Qué es Gherkin?', categoria: 'Gherkin', simple: 'Es la forma de escribir los casos de prueba en lenguaje normal, en archivos .feature. Lo puede leer cualquiera del equipo, sepa o no programar.', mas: 'Cada línea empieza con una palabra clave (Escenario, Dado, Cuando, Entonces). Aquí se escribe en español gracias a la línea <code># language: es</code>.', ejemplo: 'Escenario: Crear nómina\n  Dado que ingreso a Pagos\n  Cuando creo una nómina\n  Entonces la veo creada' },
  cucumber: { titulo: '¿Qué es Cucumber (playwright-bdd)?', categoria: 'Cucumber', simple: 'Es el traductor entre el .feature y el código. Lee cada paso en español y busca el step que tiene la misma frase para ejecutarlo.', mas: 'En esta base se usa playwright-bdd, que hace lo mismo que Cucumber pero sobre Playwright. <code>npm test -- --dry-run</code> revisa que cada paso del .feature tenga su step; si falta uno, te lo dice.', ejemplo: '.feature:  Cuando inicio sesión con "111"\nsteps.ts:  When(\'inicio sesión con {string}\', ...)' },
  playwright: { titulo: '¿Qué es Playwright?', categoria: 'Playwright', simple: 'Es la herramienta que maneja el navegador: abre páginas, hace clic, escribe y saca capturas. Es "las manos" de la prueba.', mas: 'Busca los elementos de la pantalla con localizadores (<code>getByRole</code>, <code>getByText</code>) y espera sola a que aparezcan antes de usarlos.', ejemplo: "await page.goto('https://sistema');\nawait page.getByRole('button', { name: 'Ingresar' }).click();" },
  capas: { titulo: 'Las tres capas', categoria: 'Estructura del proyecto', simple: 'Cada caso se escribe en tres archivos: el feature dice QUÉ se prueba, el step lo TRADUCE a una acción y la page sabe CÓMO hacerla en la pantalla.', mas: 'Si cambia la pantalla, solo se arregla la page. Si cambia el caso, solo el feature. Los steps solo delegan: no buscan botones ni tienen lógica.', ejemplo: 'feature → "Cuando inicio sesión"\nstep    → loginPage.ingresar()\npage    → clic en el botón Ingresar' },
  carpetas: { titulo: 'Dónde va cada archivo', categoria: 'Estructura del proyecto', simple: 'Siempre capa / requerimiento / módulo. Así se encuentra todo fácil y cada requerimiento queda separado.', mas: 'Si una página o un paso ya existe en otro requerimiento, se reutiliza desde su carpeta en vez de copiarlo. Cada página nueva se registra en <code>src/support/fixtures.ts</code>.', ejemplo: 'src/features/R100/nominas/nominas.feature\nsrc/steps/R100/nominas/nominas.steps.ts\nsrc/pages/R100/nominas/NominasPage.ts' },
  evidencia: { titulo: 'La evidencia', categoria: 'Estructura del proyecto', simple: 'Cada acción de BasePage (click, sendKeys…) saca una foto y la agrega al PDF y al reporte Allure. Así queda prueba de lo que se hizo.', mas: 'Por eso la regla: interactuar siempre con los métodos de BasePage. Un <code>locator.click()</code> directo funciona, pero no aparece en la evidencia.', ejemplo: 'await this.click(botonIngresar);  // queda en el PDF\nawait botonIngresar.click();      // no queda' },
  etiqueta: { titulo: 'Tags (@CP001)', categoria: 'Gherkin', simple: 'Son etiquetas para encontrar y ejecutar escenarios: el caso (@CP001), el módulo (@Login) y el requerimiento (@R100).', mas: 'Con <code>npm test -- --tags "@R100"</code> ejecutas todo el requerimiento. @NoAutomatizable y @DefectoConocido hacen que el escenario se salte.', ejemplo: '@CP002 @Login @R100\nEscenario: Clave incorrecta' },
  caracteristica: { titulo: 'Característica', categoria: 'Gherkin', simple: 'Es el título del archivo .feature: agrupa todos los escenarios de un mismo módulo.', mas: 'Un .feature tiene una sola Característica y muchos Escenarios. Debajo del título se puede escribir una descripción libre.', ejemplo: 'Característica: Nóminas de pago\n  Escenario: Crear nómina\n  Escenario: Eliminar nómina' },
  escenario: { titulo: 'Escenario', categoria: 'Gherkin', simple: 'Un escenario es un caso de prueba: tiene un nombre y una lista de pasos. Equivale a una fila del Excel.', mas: 'Cada escenario debe poder ejecutarse solo, sin depender de que otro haya corrido antes.', ejemplo: 'Escenario: Ingresar con usuario válido\n  Dado ...\n  Cuando ...\n  Entonces ...' },
  esquema: { titulo: 'Esquema del escenario y Ejemplos', categoria: 'Gherkin', simple: 'Es un escenario que se repite con distintos datos. Los datos van en una tabla de Ejemplos, una fila por ejecución.', mas: 'Dentro de los pasos, <code>&lt;rut&gt;</code> se reemplaza por el valor de la columna "rut" de cada fila.', ejemplo: 'Esquema del escenario: Ingresar\n  Cuando ingreso con "<rut>"\n  Ejemplos:\n    | rut        |\n    | 11111111-1 |\n    | 22222222-2 |' },
  antecedentes: { titulo: 'Antecedentes', categoria: 'Gherkin', simple: 'Son pasos que se ejecutan antes de CADA escenario del archivo, como iniciar sesión.', mas: 'Evitan repetir los mismos pasos en todos los escenarios. Úsalos solo para lo que de verdad comparten todos.', ejemplo: 'Antecedentes:\n  Dado que inicié sesión' },
  dado: { titulo: 'Dado / Cuando / Entonces', categoria: 'Gherkin', simple: 'Dado = cómo empieza (el contexto). Cuando = lo que hace el usuario. Entonces = lo que se revisa al final. "Y" y "Pero" continúan el anterior.', mas: 'En inglés son Given / When / Then. Un buen escenario tiene un solo "Cuando" principal: si tiene muchos, quizá son dos casos.', ejemplo: 'Dado que ingreso al portal\nY acepto las cookies\nCuando inicio sesión\nEntonces veo el menú' },
  comillas: { titulo: 'Datos entre comillas', categoria: 'Gherkin', simple: 'Lo que va entre comillas es un dato que cambia. Así el mismo paso sirve para distintos RUT o montos.', mas: 'En el step, <code>{string}</code> atrapa ese texto y lo entrega como parámetro a la función.', ejemplo: 'Cuando inicio sesión con "22222222-2"' },
  parametro: { titulo: 'Parámetros <dato>', categoria: 'Gherkin', simple: 'Un texto entre &lt; &gt; se reemplaza por el valor de la tabla de Ejemplos.', mas: 'El nombre entre &lt; &gt; debe ser igual al encabezado de la columna.', ejemplo: 'Cuando ingreso con "<rut>"' },
  when: { titulo: 'Given / When / Then (steps)', categoria: 'Cucumber', simple: 'Definen un step: unen una frase del .feature con el código que la ejecuta.', mas: 'Reciben la frase (con sus <code>{string}</code>) y una función. Given, When y Then funcionan igual; el nombre solo ayuda a leer. Se importan de <code>src/support/fixtures.ts</code>.', ejemplo: "When('inicio sesión con {string}', async ({ loginPage }, rut) => {\n  await loginPage.ingresar(rut);\n});" },
  marcador: { titulo: '{string} y {int}', categoria: 'Cucumber', simple: 'Son huecos en la frase del step. {string} atrapa un texto entre comillas y {int} un número.', mas: 'Lo atrapado llega como parámetro a la función, en el mismo orden en que aparece en la frase.', ejemplo: "When('transfiero {int} a {string}', async ({ pagosPage }, monto, rut) => ...)" },
  fixture: { titulo: 'Fixture (loginPage)', categoria: 'Playwright', simple: 'Es algo que Playwright te entrega ya listo. Aquí te da la página creada: solo la pides por su nombre.', mas: 'Las páginas se registran en <code>src/support/fixtures.ts</code>. Así cada step pide la que necesita entre llaves y no tiene que crearla.', ejemplo: 'async ({ loginPage, pagosPage }) => { ... }' },
  localizador: { titulo: 'Localizadores (getByRole)', categoria: 'Playwright', simple: 'Le dicen a Playwright qué elemento de la pantalla usar, como lo vería una persona: "el botón que dice Ingresar".', mas: 'Preferir <code>getByRole</code> y texto visible: si cambian los colores o el HTML, la prueba sigue funcionando. Usar <code>#id</code> solo si el elemento no tiene nombre.', ejemplo: "page.getByRole('button', { name: 'Ingresar' })\npage.getByText('Nómina creada')\npage.locator('#rut')" },
  acciones: { titulo: 'click, sendKeys, selectText', categoria: 'Estructura del proyecto', simple: 'Hacen clic, escriben en un campo y eligen de una lista. Son de BasePage y dejan una foto en la evidencia.', mas: 'Si usas <code>locator.click()</code> directo funciona, pero no aparece en el PDF ni en Allure. Por eso se usan siempre los de BasePage.', ejemplo: 'await this.sendKeys(campoRut, rut);\nawait this.click(botonIngresar);' },
  validar: { titulo: 'validarVisible y validar', categoria: 'Estructura del proyecto', simple: 'Revisan que la pantalla muestre lo esperado. Si no, la prueba falla y queda la foto.', mas: '<code>validarVisible(mensaje, elemento)</code> revisa que algo se vea. Si la condición es otra (un monto, un texto exacto), se usa <code>validar(this.pdfReport, mensaje, condicion)</code>.', ejemplo: "await this.validarVisible('Se ve la nómina', filaNomina);" },
  basepage: { titulo: 'BasePage', categoria: 'Estructura del proyecto', simple: 'Es la página "madre": tiene click, sendKeys, validarVisible y la evidencia. Todas las pages la heredan.', mas: 'Está en <code>src/pages/BasePage.ts</code> y es de la base: no se edita en los proyectos.', ejemplo: 'export class NominasPage extends BasePage { ... }' },
  pagina: { titulo: 'Page (LoginPage)', categoria: 'Estructura del proyecto', simple: 'Una page representa una pantalla del sistema: sabe dónde está cada cosa y cómo usarla.', mas: 'Tiene localizadores, acciones y verificaciones. Sus textos para la evidencia van en <code>&lt;Modulo&gt;Mensajes.ts</code>.', ejemplo: 'class LoginPage extends BasePage {\n  async ingresar(rut: string) { ... }\n}' },
  variable: { titulo: 'Variables (const, let)', categoria: 'Programación', simple: 'Una variable es una caja con nombre donde guardas un dato para usarlo después. const no cambia; let sí puede cambiar.', mas: 'Se prefiere <code>const</code>: si no hace falta cambiar el valor, así nadie lo cambia por error.', ejemplo: 'const rut = "11111111-1";\nlet intentos = 0;\nintentos = intentos + 1;' },
  funcion: { titulo: 'Funciones', categoria: 'Programación', simple: 'Una función es una receta con nombre: recibe datos, hace algo y puede devolver un resultado. Se escribe una vez y se usa muchas.', mas: 'Lo que va entre paréntesis son los datos que recibe (parámetros). En una clase, las funciones se llaman métodos.', ejemplo: 'function saludar(nombre) {\n  return "Hola " + nombre;\n}\nsaludar("Ana"); // "Hola Ana"' },
  return: { titulo: 'return', categoria: 'Programación', simple: 'Entrega el resultado de una función a quien la llamó y termina la función ahí.', mas: 'Una función sin return termina al llegar al final y no entrega nada (undefined).', ejemplo: 'function doble(numero) {\n  return numero * 2;\n}' },
  condicion: { titulo: 'if / else', categoria: 'Programación', simple: 'Hace que el programa decida: SI pasa esto, haz esto; SI NO, haz lo otro.', mas: 'La condición va entre paréntesis y debe ser verdadera o falsa. En las pruebas se usa poco: un escenario debería hacer siempre lo mismo.', ejemplo: 'if (monto > 0) {\n  await pagar();\n} else {\n  await cancelar();\n}' },
  ciclo: { titulo: 'for / of', categoria: 'Programación', simple: 'Repite algo para cada elemento de una lista.', mas: '<code>for (const fila of filas)</code> recorre la lista "filas" y en cada vuelta "fila" es el elemento actual.', ejemplo: 'for (const rut of ["111", "222"]) {\n  await buscar(rut);\n}' },
  booleano: { titulo: 'true / false', categoria: 'Programación', simple: 'Verdadero y falso. Es el tipo de dato de las respuestas de sí o no.', mas: 'En TypeScript su tipo es <code>boolean</code>. Las condiciones de un if terminan siendo true o false.', ejemplo: 'const visible = true;\nif (visible) { ... }' },
  async: { titulo: 'async (asíncrono)', categoria: 'Programación', simple: 'Marca una función que hace cosas que toman tiempo, como esperar que cargue una página. Dentro de ella se puede usar await.', mas: 'El navegador no responde al instante: el programa pide algo y la respuesta llega después. Eso es "asíncrono". async/await permite escribirlo en orden, como si fuera instantáneo.', ejemplo: 'async function ingresar() {\n  await abrirPagina();\n  await escribirRut();\n}' },
  await: { titulo: 'await (esperar)', categoria: 'Programación', simple: 'Significa "espera a que esto termine antes de seguir". Sin await, el código seguiría antes de que el navegador haya escrito el RUT.', mas: 'Solo se usa dentro de una función async. Si olvidas un await, la prueba puede fallar al azar porque las acciones se cruzan.', ejemplo: 'await this.click(boton);\nawait this.validarVisible(...);' },
  promesa: { titulo: 'Promise', categoria: 'Programación', simple: 'Es un "te lo entrego después": el resultado de algo que todavía no termina. await espera a que la promesa se cumpla.', mas: 'Toda función async devuelve una Promise. <code>Promise&lt;void&gt;</code> significa "termina después y no entrega nada".', ejemplo: 'async ingresar(): Promise<void> { ... }' },
  flecha: { titulo: 'Función flecha =>', categoria: 'Programación', simple: 'Forma corta de escribir una función: a la izquierda los datos que recibe, a la derecha lo que hace.', mas: '<code>({ loginPage }, rut) =&gt; { ... }</code> recibe la página (sacada con llaves de un objeto más grande) y el RUT.', ejemplo: 'const sumar = (a, b) => a + b;' },
  import: { titulo: 'import / from', categoria: 'TypeScript', simple: 'Trae código de otro archivo para usarlo aquí. Es como decir "voy a usar la herramienta When que está en fixtures".', mas: 'Lo que un archivo marca con <code>export</code>, otro lo trae con <code>import</code>. <code>../</code> sube una carpeta.', ejemplo: "import { When } from '../../support/fixtures';" },
  export: { titulo: 'export', categoria: 'TypeScript', simple: 'Permite que otros archivos usen esto. Sin export, solo se puede usar dentro del mismo archivo.', mas: 'Las pages se exportan para que <code>fixtures.ts</code> las pueda importar y entregar a los steps.', ejemplo: 'export class NominasPage extends BasePage { }' },
  tipo: { titulo: 'Tipos (string, number…)', categoria: 'TypeScript', simple: 'Dicen qué clase de dato es: string = texto, number = número, boolean = sí/no, void = nada.', mas: 'Se escriben después de dos puntos: <code>rut: string</code>. Si pasas un dato del tipo equivocado, TypeScript te avisa antes de ejecutar.', ejemplo: 'function pagar(rut: string, monto: number): void { }' },
  clase: { titulo: 'class', categoria: 'TypeScript', simple: 'Una clase es un molde que junta datos y funciones de una misma cosa. Cada page es una clase.', mas: 'Las funciones dentro de una clase se llaman métodos y los datos, propiedades.', ejemplo: 'class LoginPage {\n  async ingresar() { }\n}' },
  herencia: { titulo: 'extends (herencia)', categoria: 'TypeScript', simple: '"extends BasePage" significa que la page hereda todo lo de BasePage, sin escribirlo de nuevo.', mas: 'Por eso una page puede usar <code>this.click</code> aunque no lo haya definido: viene de BasePage.', ejemplo: 'class LoginPage extends BasePage { }' },
  this: { titulo: 'this', categoria: 'TypeScript', simple: 'Significa "esta misma página". this.click es el click que se heredó de BasePage.', mas: 'Dentro de una clase, this da acceso a sus propiedades (<code>this.page</code>) y métodos (<code>this.ingresar()</code>).', ejemplo: 'await this.click(this.botonIngresar);' },
  new: { titulo: 'new', categoria: 'TypeScript', simple: 'Crea un objeto nuevo a partir de una clase (el molde).', mas: 'En la base no hace falta escribir <code>new LoginPage(page)</code> en los steps: fixtures.ts lo hace por ti.', ejemplo: 'const pagina = new LoginPage(page);' },
  visibilidad: { titulo: 'private / readonly', categoria: 'TypeScript', simple: 'private: solo se usa dentro de la clase. readonly: no se puede cambiar después de crearlo.', mas: 'Se usan en los localizadores de una page para que nadie de afuera los cambie por error.', ejemplo: "private readonly botonIngresar = this.page.getByRole('button', { name: 'Ingresar' });" },
};

const PALABRAS = {
  import: 'import', from: 'import', export: 'export', const: 'variable', let: 'variable', var: 'variable', async: 'async', await: 'await',
  return: 'return', class: 'clase', extends: 'herencia', this: 'this', new: 'new', function: 'funcion', if: 'condicion', else: 'condicion',
  for: 'ciclo', of: 'ciclo', true: 'booleano', false: 'booleano', private: 'visibilidad', readonly: 'visibilidad', public: 'visibilidad',
  type: 'tipo', interface: 'tipo',
};
const SECCIONES = {
  Feature: 'caracteristica', Característica: 'caracteristica', Funcionalidad: 'caracteristica', Escenario: 'escenario', Scenario: 'escenario',
  Ejemplo: 'escenario', 'Esquema del escenario': 'esquema', 'Scenario Outline': 'esquema', Ejemplos: 'esquema', Examples: 'esquema',
  Antecedentes: 'antecedentes', Background: 'antecedentes', Contexto: 'antecedentes',
};
const SIMPLES = /\b(getByRole|getByText|getByLabel|getByPlaceholder|locator|sendKeys|click|selectText|validarVisible|validar|string|number|boolean|void|\w+Page)\b|=&gt;/g;
const PIEZAS = /<span class="(gh-[\w-]+)">([^<]*)<\/span>|<[^>]+>|[^<]+/g;

function conceptoDePalabra(palabra) {
  if (palabra === '=&gt;') return 'flecha';
  if (/^(getBy|locator)/.test(palabra)) return 'localizador';
  if (/^(sendKeys|click|selectText)$/.test(palabra)) return 'acciones';
  if (/^validar/.test(palabra)) return 'validar';
  if (/^(string|number|boolean|void)$/.test(palabra)) return 'tipo';
  if (palabra === 'BasePage') return 'basepage';
  if (/^[a-z]\w*Page$/.test(palabra)) return 'fixture';
  if (/^[A-Z]\w*Page$/.test(palabra)) return 'pagina';
  return null;
}

function conceptoDeSpan(clase, texto, esFeature) {
  if (clase === 'gh-tag') return 'etiqueta';
  if (esFeature) {
    if (clase === 'gh-seccion') return SECCIONES[texto.replace(/:$/, '')] ?? null;
    if (clase === 'gh-paso') return 'dado';
    if (clase === 'gh-texto') return 'comillas';
    if (clase === 'gh-param') return 'parametro';
    return null;
  }
  if (clase === 'gh-seccion') return PALABRAS[texto] ?? null;
  if (clase === 'gh-paso') return /^(Given|When|Then)$/.test(texto) ? 'when' : texto === 'Promise' ? 'promesa' : conceptoDePalabra(texto);
  if (clase === 'gh-texto' && /\{(string|int)\}/.test(texto)) return 'marcador';
  return null;
}

const envolver = (id, html) => `<button type="button" class="concepto" data-c="${id}" title="${esc(CONCEPTOS[id].titulo)}">${html}</button>`;

export function marcarConceptos(html, ruta) {
  const esFeature = ruta.endsWith('.feature');
  return html.replace(PIEZAS, (pieza, clase, texto) => {
    if (clase) {
      const id = conceptoDeSpan(clase, texto, esFeature);
      return id ? envolver(id, pieza) : pieza;
    }
    if (pieza.startsWith('<') || esFeature) return pieza;
    return pieza.replace(SIMPLES, (palabra) => {
      const id = conceptoDePalabra(palabra);
      return id ? envolver(id, palabra) : palabra;
    });
  });
}

const ROLES = {
  button: 'el botón', textbox: 'el campo', link: 'el enlace', combobox: 'la lista', checkbox: 'la casilla', radio: 'la opción',
  heading: 'el título', cell: 'la celda', row: 'la fila', tab: 'la pestaña', option: 'la opción', menuitem: 'la opción del menú', dialog: 'la ventana',
};
const ETIQUETAS_GLOSA = { dado: 'Paso', gherkin: 'Idioma', acciones: 'Acción', localizador: 'Localizador', validar: 'Verificación', esquema: 'Ejemplos', etiqueta: 'Tags', fixture: 'Page', when: 'Step', variable: 'Variable' };
const RESERVADAS = /^(if|for|while|switch|catch|function|return)$/;

function objetivo(linea) {
  const rol = /getByRole\(\s*['"](\w+)['"]\s*,\s*\{\s*name:\s*['"]([^'"]+)['"]/.exec(linea);
  if (rol) return `${ROLES[rol[1]] ?? rol[1]} "${rol[2]}"`;
  const texto = /getByText\(\s*['"]([^'"]+)['"]/.exec(linea);
  if (texto) return `el texto "${texto[1]}"`;
  const selector = /locator\(\s*['"]([^'"]+)['"]/.exec(linea);
  if (selector) return `el elemento ${selector[1]}`;
  return null;
}

function glosaGherkin(linea) {
  if (/^#\s*language/.test(linea)) return { id: 'gherkin', texto: 'El archivo está escrito en español' };
  if (linea.startsWith('@')) {
    const caso = /@(CP\d+)/i.exec(linea)?.[1];
    const requerimiento = /@(R\d+)/i.exec(linea)?.[1];
    const modulo = linea.split(/\s+/).map((tag) => tag.slice(1)).find((tag) => tag && tag !== caso && tag !== requerimiento && !/^(NoAutomatizable|DefectoConocido)$/.test(tag));
    return { id: 'etiqueta', texto: [caso && `Caso ${caso}`, modulo && `módulo ${modulo}`, requerimiento && `requerimiento ${requerimiento}`].filter(Boolean).join(', ') || 'Etiquetas para encontrar el escenario' };
  }
  const seccion = /^(Característica|Feature|Funcionalidad|Escenario|Scenario|Esquema del escenario|Scenario Outline|Ejemplos|Examples|Antecedentes|Background):\s*(.*)$/.exec(linea);
  if (seccion) {
    const [, palabra, titulo] = seccion;
    if (/^(Característica|Feature|Funcionalidad)$/.test(palabra)) return { id: 'caracteristica', texto: `Agrupa los casos de "${titulo}"` };
    if (/^(Escenario|Scenario)$/.test(palabra)) return { id: 'escenario', texto: `Un caso de prueba: "${titulo}"` };
    if (/^(Ejemplos|Examples)$/.test(palabra)) return { id: 'esquema', texto: 'Datos: una fila por cada ejecución' };
    if (/^(Antecedentes|Background)$/.test(palabra)) return { id: 'antecedentes', texto: 'Se ejecuta antes de cada escenario' };
    return { id: 'esquema', texto: `Caso que se repite con cada fila de Ejemplos: "${titulo}"` };
  }
  if (linea.startsWith('|')) return { id: 'esquema', texto: 'Fila de datos' };
  const paso = /^(Dado|Dada|Dados|Dadas|Given|Cuando|When|Entonces|Then|Y|E|And|Pero|But)\s/.exec(linea);
  if (!paso) return null;
  const tipo = /^(Dado|Dada|Dados|Dadas|Given)$/.test(paso[1]) ? 'Contexto: cómo empieza el caso'
    : /^(Cuando|When)$/.test(paso[1]) ? 'Lo que hace el usuario'
    : /^(Entonces|Then)$/.test(paso[1]) ? 'Lo que se revisa al final' : 'Sigue el paso anterior';
  const dato = /"([^"]*)"/.exec(linea)?.[1];
  return { id: 'dado', texto: dato === undefined ? tipo : `${tipo} (dato: "${dato}")` };
}

function glosaTs(linea) {
  if (!linea || /^[})\];,]+$/.test(linea) || linea.startsWith('//') || linea.startsWith('*') || linea.startsWith('/*')) return null;
  const importado = /^import\s+(?:type\s+)?\{\s*([^}]*)\}\s*from\s*['"]([^'"]+)['"]/.exec(linea);
  if (importado) return { id: 'import', texto: `Trae ${importado[1].trim()} de ${importado[2].split('/').at(-1)}` };
  if (linea.startsWith('import')) return { id: 'import', texto: 'Trae código de otro archivo' };
  const step = /\b(Given|When|Then)\(\s*['"]([^'"]+)['"]/.exec(linea);
  if (step) return { id: 'when', texto: `Une el paso "${step[2]}" con su código` };
  const herencia = /class\s+(\w+)\s+extends\s+(\w+)/.exec(linea);
  if (herencia) return { id: 'herencia', texto: `La pantalla ${herencia[1]}; hereda las acciones de ${herencia[2]}` };
  const clase = /class\s+(\w+)/.exec(linea);
  if (clase) return { id: 'clase', texto: `Molde de ${clase[1]}` };
  const accion = /\.(click|sendKeys|selectText)\(\s*([^,)]*)/.exec(linea);
  if (accion) {
    const destino = objetivo(linea) ?? accion[2].replace(/^this\./, '').trim();
    if (accion[1] === 'click') return { id: 'acciones', texto: `Hace clic en ${destino} y deja la foto` };
    if (accion[1] === 'selectText') return { id: 'acciones', texto: `Elige una opción en ${destino} y deja la foto` };
    const valor = /,\s*([^)]+)\)\s*;?\s*$/.exec(linea)?.[1]?.trim() ?? 'el dato';
    return { id: 'acciones', texto: `Escribe ${valor} en ${destino} y deja la foto` };
  }
  const validacion = /validarVisible\(\s*['"]([^'"]+)['"]/.exec(linea);
  if (validacion) return { id: 'validar', texto: `Revisa: "${validacion[1]}"; si no se ve, falla` };
  if (/\bvalidar\(/.test(linea)) return { id: 'validar', texto: 'Revisa una condición; si no se cumple, falla' };
  const guardado = /^(?:private\s+|public\s+|protected\s+)?(?:readonly\s+)?(?:const\s+|let\s+)?(\w+)\s*=/.exec(linea);
  const destino = objetivo(linea);
  if (guardado && destino) return { id: 'localizador', texto: `Guarda dónde está ${destino}` };
  if (destino) return { id: 'localizador', texto: `Busca ${destino}` };
  const metodo = /^(?:async\s+)?(\w+)\s*\(([^)]*)\)\s*(?::\s*[^{]+)?\{$/.exec(linea);
  if (metodo && !RESERVADAS.test(metodo[1])) {
    const recibe = metodo[2].split(',').map((parametro) => parametro.split(':')[0].trim()).filter(Boolean);
    return { id: linea.startsWith('async') ? 'async' : 'funcion', texto: `Acción "${metodo[1]}"${recibe.length ? ` (recibe ${recibe.join(', ')})` : ''}` };
  }
  const pedido = /^await\s+(\w+Page)\.(\w+)\(/.exec(linea);
  if (pedido) return { id: 'fixture', texto: `Le pide a ${pedido[1]} que haga "${pedido[2]}"` };
  if (/^return\b/.test(linea)) return { id: 'return', texto: 'Entrega el resultado' };
  if (/^if\s*\(/.test(linea)) return { id: 'condicion', texto: 'Decide según una condición' };
  if (/^for\s*\(/.test(linea)) return { id: 'ciclo', texto: 'Repite para cada elemento' };
  if (guardado) return { id: 'variable', texto: `Guarda "${guardado[1]}" para usarlo después` };
  if (/^await\b/.test(linea)) return { id: 'await', texto: 'Espera a que esto termine antes de seguir' };
  return null;
}

export function glosaDeLinea(linea, ruta) {
  const limpia = linea.trim();
  if (!limpia) return null;
  return ruta.endsWith('.feature') ? glosaGherkin(limpia) : glosaTs(limpia);
}

export function codigoConNotas(lineas, htmlLineas, ruta, escribiendo) {
  const ultima = lineas.length - 1;
  const filas = lineas.map((linea, indice) => {
    const glosa = glosaDeLinea(linea, ruta);
    const actual = escribiendo && indice === ultima;
    return `<div class="linea-codigo${actual ? ' actual' : ''}"${glosa ? ` data-concepto="${glosa.id}"` : ''}><span class="numero-linea" aria-hidden="true">${indice + 1}</span><code>${marcarConceptos(htmlLineas[indice] ?? '', ruta) || ' '}${actual ? '<span class="cursor-codigo"></span>' : ''}</code>${glosa ? `<button type="button" class="glosa" data-c="${glosa.id}"><b>${esc(ETIQUETAS_GLOSA[glosa.id] ?? (CONCEPTOS[glosa.id]?.titulo ?? '').split(/ \(|, /)[0])}</b> ${esc(glosa.texto)}</button>` : '<span class="glosa vacia"></span>'}</div>`;
  });
  return `<p class="intro-archivo">${icono('graduation-cap')}<span><b>${esc(ruta.split('/').at(-1))}</b> · ${esc(explicarCapa(ruta).texto)}</span></p>${filas.join('')}`;
}

export function panelAprender() {
  return `<div class="panel-aprender" id="panel-aprender">
    <div class="vistas-aprender" role="tablist" aria-label="Modo aprender">
      <button type="button" role="tab" data-vista="concepto" aria-selected="true">Concepto</button>
      <button type="button" role="tab" data-vista="archivo" aria-selected="false">Este archivo</button>
      <button type="button" role="tab" data-vista="donde" aria-selected="false">Dónde va</button>
      <button type="button" role="tab" data-vista="temas" aria-selected="false">Todos los temas</button>
    </div>
    <div class="contenido-aprender" id="contenido-aprender" aria-live="polite"></div>
    <div class="vistos-aprender" id="vistos-aprender"></div>
    ${conClaude() ? `<form class="preguntar-aprender" id="preguntar-aprender">
      <input name="pregunta" autocomplete="off" placeholder="¿No quedó claro? Pregúntale a Claude…" aria-label="Pregunta para Claude">
      <button class="boton" type="submit">${icono('message-circle-question')}Preguntar</button>
    </form>
    <div class="respuesta-aprender" id="respuesta-aprender" aria-live="polite" hidden></div>` : ''}
  </div>`;
}

function explicarCapa(ruta) {
  if (ruta.endsWith('.feature')) return { capa: 'feature', texto: 'Describe el caso en palabras, igual que el Excel. No tiene código: cualquiera del equipo lo puede leer y revisar.' };
  if (/(^|\/)steps\/|\.steps\./.test(ruta)) return { capa: 'steps', texto: 'Conecta cada frase del feature con una acción de la page. Solo delega: no busca botones ni tiene lógica.' };
  return { capa: 'page', texto: 'Sabe dónde está cada cosa de la pantalla y cómo usarla. Si mañana cambia un botón, solo se arregla aquí.' };
}

function rutasHermanas(ruta) {
  const partes = /src\/(features|steps|pages)\/([^/]+)\/([^/]+)\//.exec(ruta);
  if (!partes) return [ruta];
  const [, , requerimiento, modulo] = partes;
  return [
    `src/features/${requerimiento}/${modulo}/${modulo}.feature`,
    `src/steps/${requerimiento}/${modulo}/${modulo}.steps.ts`,
    `src/pages/${requerimiento}/${modulo}/${modulo[0].toUpperCase()}${modulo.slice(1)}Page.ts`,
    'src/support/fixtures.ts',
  ];
}

export function activarAprender(raiz, archivoActual) {
  const panel = raiz.querySelector('#panel-aprender');
  const contenido = raiz.querySelector('#contenido-aprender');
  const vistos = new Set(JSON.parse(localStorage.getItem(CLAVE_VISTOS) ?? '[]').filter((id) => CONCEPTOS[id]));
  let vista = 'archivo';
  let actual = 'capas';

  function pintar() {
    for (const pestana of panel.querySelectorAll('[data-vista]')) pestana.setAttribute('aria-selected', String(pestana.dataset.vista === vista));
    const ruta = archivoActual()?.ruta ?? '';
    if (vista === 'concepto') {
      const concepto = CONCEPTOS[actual];
      vistos.add(actual);
      localStorage.setItem(CLAVE_VISTOS, JSON.stringify([...vistos]));
      contenido.innerHTML = `<span class="categoria-aprender">${concepto.categoria}</span><h3>${concepto.titulo}</h3><p>${concepto.simple}</p>
        <details><summary>Quiero saber más</summary><p>${concepto.mas}</p></details>
        <details><summary>Ver un ejemplo</summary><pre class="ejemplo-aprender">${esc(concepto.ejemplo)}</pre></details>
        <p class="pista-aprender">Haz clic en cualquier palabra subrayada del código.</p>`;
    } else if (vista === 'archivo') {
      const { capa, texto } = explicarCapa(ruta);
      contenido.innerHTML = ruta
        ? `<span class="categoria-aprender">Capa ${capa}</span><h3>${esc(ruta.split('/').at(-1))}</h3><p>${texto}</p>
          <p>El <b>feature</b> dice qué se prueba, el <b>step</b> traduce cada frase a una acción y la <b>page</b> sabe hacerla en la pantalla.</p>`
        : '<p>Cuando Claude escriba un archivo, aquí verás para qué sirve.</p>';
    } else if (vista === 'donde') {
      contenido.innerHTML = `<span class="categoria-aprender">Estructura</span><h3>Dónde va cada archivo</h3>
        <ul class="arbol-aprender">${rutasHermanas(ruta).map((item) => `<li class="${item === ruta ? 'aqui' : ''}">${esc(item)}</li>`).join('')}</ul>
        <p>Siempre <b>capa / requerimiento / módulo</b>. Si una página ya existe en otro requerimiento, se reutiliza en vez de copiarla.</p>`;
    } else {
      contenido.innerHTML = CATEGORIAS.map((categoria) => `<h3 class="tema-aprender">${categoria}</h3><div class="chips-aprender">${Object.entries(CONCEPTOS)
        .filter(([, concepto]) => concepto.categoria === categoria)
        .map(([id, concepto]) => `<button type="button" class="chip-aprender ${vistos.has(id) ? 'visto' : ''}" data-c="${id}">${esc(concepto.titulo)}</button>`).join('')}</div>`).join('');
    }
    raiz.querySelector('#vistos-aprender').textContent = `Llevas ${vistos.size} de ${Object.keys(CONCEPTOS).length} conceptos.`;
    for (const marcado of raiz.querySelectorAll('.concepto')) marcado.classList.toggle('elegido', vista === 'concepto' && marcado.dataset.c === actual);
    for (const linea of raiz.querySelectorAll('.linea-codigo')) linea.classList.toggle('elegida', vista === 'concepto' && linea.dataset.concepto === actual);
  }

  function mostrar(id) {
    if (!CONCEPTOS[id]) return;
    actual = id;
    vista = 'concepto';
    pintar();
  }

  raiz.addEventListener('click', (evento) => {
    const concepto = evento.target.closest('[data-c]');
    const pestana = evento.target.closest('.vistas-aprender [data-vista]');
    if (concepto) mostrar(concepto.dataset.c);
    if (pestana) {
      vista = pestana.dataset.vista;
      pintar();
    }
  });

  raiz.querySelector('#preguntar-aprender')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const entrada = evento.target.elements.pregunta;
    const pregunta = entrada.value.trim();
    if (!pregunta) return entrada.focus();
    const destino = raiz.querySelector('#respuesta-aprender');
    destino.hidden = false;
    destino.innerHTML = `${spinner('chico')}Claude está pensando…`;
    await conCarga(evento.submitter, 'Preguntando…', async () => {
      try {
        const { respuesta } = await api('POST', '/api/aprender', { pregunta, concepto: vista === 'concepto' ? CONCEPTOS[actual].titulo : '', ruta: archivoActual()?.ruta ?? '' });
        destino.innerHTML = `<p class="pregunta-hecha">${esc(pregunta)}</p><p class="texto-respuesta">${esc(respuesta)}</p>`;
        entrada.value = '';
      } catch (error) {
        destino.innerHTML = `<p class="falla">${esc(error.message)}</p>`;
      }
    });
  });

  pintarIconos(panel);
  pintar();
  return { mostrar, pintar };
}
