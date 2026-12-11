import { excelDelRequerimiento, textoDeHojas } from './planilla';
import { agregarClavesNuevas, carpetaPrivada, clavesEnElCodigo, escribirSecretos, esPrivado, instruccionDeAcceso } from './secretos';
import { entornoEnVivo } from './mcp';
import { guardarEdicion, leerParaEditar } from './editor';
import { mapaDeLaBase } from './mapa';
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { motivoCorto, partirPregunta } from './resultados';
import { mapaDelProyecto } from './ayudante';
import { RAIZ, resolverRutaSegura } from './archivos';
import { explicarFalloDeCarga } from '../../../plantilla/src/utilidades/conexion';
import { EN_VIVO, type ModoEnVivo } from '../../../plantilla/src/utilidades/navegador';
import { comandoClaude } from './asistente';
import { listarDocumentos, prepararDocumentos } from './documentos';
import { escenariosEnDisco } from './escenarios';
import { cargarCatalogo } from './catalogo';
import { anotarResultado, capturaDelFallo, creados, carpetaDelReporte, instruccionExistente, lineaDePrueba, perfilExistente, separarPropios, sinPruebas } from './existente';
import { recordarEvidencia } from './historialEvidencia';
import { abrirNavegadorDeClaude, limpiarEnVivo, paginaEnVivo, type NavegadorDeClaude } from './enVivo';
import { SECRETOS } from './claude';
import { consultarCuota } from './cuota';
import { reparar } from './reparar';
import { exigirRequisitos } from './requisitos';
import { parteDeLaCuenta, partePropia } from './reparto';
import { ARCHIVO_EVENTOS, avisos, ejecucionEnCurso, ejecutar, revisarConexion } from './ejecucion';
import { nuevoEscenarioDesdeCaso } from './gherkin';
import { configuracionMcp } from './mcp';
import { type Copia, restaurarPerdidas, tomarCopia } from './proteccion';
import { leerPistas } from './planilla';
import { casosConEstado } from './requerimientos';
import { anotarAntes, anotarDespues, descartarTrabajo, instruccionDeContinuar, olvidarTrabajo, sobrantesDelTexto, trabajosPendientes } from './trabajo';
import { incumplimientos, instruccionDeReglas } from './reglas';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

export type EstadoAutomatizacion = 'pendiente' | 'escribiendo' | 'ejecutando' | 'corrigiendo' | 'esperando' | 'listo' | 'fallo' | 'detenido';

export type AlFallar = 'pausar' | 'seguir';

export interface PasoVisto {
  numero: number;
  titulo: string;
  resultado: string;
  captura?: string;
}

export interface Pregunta {
  detalle?: string;
  texto: string;
  captura?: string;
  pasos?: PasoVisto[];
  pasosExcel?: string;
}

export interface CasoAutomatizado {
  id: string;
  nombre: string;
  estado: EstadoAutomatizacion;
  intentos: number;
  modelo?: string;
  escalera?: string[];
  motivo?: string;
  pregunta?: Pregunta;
  archivos: string[];
}

export interface ArchivoTocado {
  ruta: string;
  caso: string;
  lineas: number;
}

export type Cuota = Record<string, { usado: number; reinicia: number }>;

export function cuotaDelEvento(evento: { type?: string; rate_limit_info?: { unifiedWindows?: Record<string, { utilization?: number; resetsAt?: number }> } }): Cuota | null {
  if (evento.type !== 'rate_limit_event') return null;
  const ventanas = Object.entries(evento.rate_limit_info?.unifiedWindows ?? {})
    .filter(([, ventana]) => typeof ventana.utilization === 'number')
    .map(([nombre, ventana]) => [nombre, { usado: ventana.utilization!, reinicia: ventana.resetsAt ?? 0 }]);
  return ventanas.length ? Object.fromEntries(ventanas) as Cuota : null;
}

export function gastoDelMes(sumar = 0): number {
  const archivo = process.env.RUNLY_GASTO ?? path.join(os.homedir(), '.runly', 'gasto.json');
  const mes = new Date().toLocaleDateString('en-CA').slice(0, 7);
  let total = 0;
  try {
    const guardado = JSON.parse(fs.readFileSync(archivo, 'utf-8'));
    if (guardado.mes === mes) total = Number(guardado.dolares) || 0;
  } catch {
    total = 0;
  }
  if (sumar <= 0) return total;
  total += sumar;
  try {
    fs.mkdirSync(path.dirname(archivo), { recursive: true });
    fs.writeFileSync(archivo, JSON.stringify({ mes, dolares: total }));
  } catch {
    return total;
  }
  return total;
}

export interface Automatizacion {
  requerimiento: string;
  modulo: string;
  casos: CasoAutomatizado[];
  archivos: ArchivoTocado[];
  enCurso: boolean;
  actividad: string;
  inicio: string;
  fin?: string;
  tokens: number;
  costo: number;
  cuota?: Cuota;
  cuotaInicial?: Cuota;
  parte?: Record<string, number>;
  sesiones?: string[];
  gastoMes?: number;
  pausa?: string;
  pantalla?: { imagen: string; titulo: string };
  conPagina?: boolean;
  codigo?: Array<{ ruta: string; texto: string }>;
}

interface Opciones {
  requerimiento: string;
  modulo: string;
  casos?: string[];
  arreglo?: string;
  comandoAsistente?: string[];
  comandoPruebas?: string[];
  comprobarConexion?: () => Promise<{ ok: boolean; mensaje: string }>;
  alFallar?: AlFallar;
  reintentoConexion?: number;
}

interface DatosCaso {
  id: string;
  nombre: string;
  pasos: string;
  esperado: string;
  datos?: string;
}

interface Respuesta {
  sobran?: string[];
  sesion: string | null;
  error: string | null;
  pregunta: string | null;
  imagen: string | null;
}

const ARCHIVO = path.join(RAIZ, 'target', 'ui', 'automatizacion.json');
const CARPETA_PREGUNTAS = path.join(RAIZ, 'target', 'ui', 'preguntas');
const INTENTOS = 3;
export const MODELOS = ['sonnet', 'sonnet', 'opus'];
const MODELOS_SENCILLOS = ['haiku', 'sonnet', 'opus'];
const PASOS_SENCILLOS = 10;

export function modelosPara(caso: { pasos?: string; esperado?: string }): string[] {
  const pasos = (caso.pasos ?? '').split('\n').filter((linea) => linea.trim()).length;
  return pasos > 0 && pasos <= PASOS_SENCILLOS && caso.esperado?.trim() ? MODELOS_SENCILLOS : MODELOS;
}
const HERRAMIENTAS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash'];
const SIN_USO = ['drag', 'drop', 'emulate_media', 'evaluate', 'network_request', 'network_requests', 'resize', 'run_code_unsafe', 'console_messages', 'tabs']
  .map((accion) => `mcp__playwright__browser_${accion}`);
const VEDADOS = [...SECRETOS, 'Bash(env:*)', 'Bash(printenv:*)'];
const PROTEGIDOS = ['.claude/**', '.git/**', '.mcp.json', 'package.json', 'package-lock.json', 'npm-shrinkwrap.json', '.npmrc', '**/.npmrc', 'runly.json', 'node_modules/**'].map((ruta) => `Edit(${ruta})`);
const PERMITIDAS = [...HERRAMIENTAS.filter((herramienta) => herramienta !== 'Bash'), 'Bash(npx bddgen:*)', 'Bash(npm run tsc:*)', 'mcp__playwright'];
const PERMITIDAS_EXISTENTE = [...PERMITIDAS.filter((herramienta) => !herramienta.startsWith('Bash')), 'Bash(npx playwright test --list:*)', 'Bash(npx bddgen:*)', 'Bash(npx tsc --noEmit:*)', 'Bash(npx cucumber-js --dry-run:*)'];
const TERMINADOS: EstadoAutomatizacion[] = ['listo', 'fallo', 'detenido'];
const SIN_CONEXION = /net::ERR_|ENOTFOUND|ECONNREFUSED|ECONNRESET|CloudFront/;

let actual: Automatizacion | null = null;
let acceso: { ruta: string; nombres: string[] } | null = null;
let notas: string[] = [];
let detenido = false;
let proceso: ChildProcess | null = null;
let respuestas: Array<{ id: string; texto: string | null; pregunta: string }> = [];
let pasosDelExcel = new Map<string, string>();
let datosDelExcel = new Map<string, { nombre: string; esperado: string; datos?: string }>();
let avisarRespuesta: (() => void) | null = null;
let mcpEnVivo: string | null = null;
let esperandoRed = false;
let ultimaSesion: string | null = null;
let alFallar: AlFallar = 'pausar';
let modoVivo: ModoEnVivo = 'sin-ventana';
const sesiones = new Map<string, string>();
const copias = new Map<string, Copia>();
const copiadas = new Map<string, number>();

export function automatizacionEnCurso(): boolean {
  return Boolean(actual?.enCurso);
}

export function estadoDeAutomatizacion(): Automatizacion | null {
  if (actual) return actual;
  try {
    const guardada = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) as Automatizacion;
    guardada.pausa = undefined;
    if (guardada.enCurso) {
      guardada.enCurso = false;
      guardada.actividad = 'Se interrumpió';
      for (const caso of guardada.casos) {
        if (!TERMINADOS.includes(caso.estado)) caso.estado = 'pendiente';
      }
    }
    return { ...guardada, archivos: guardada.archivos ?? [], costo: guardada.costo ?? 0 };
  } catch {
    return null;
  }
}

function guardar(): void {
  if (!actual) return;
  const url = paginaEnVivo()?.url();
  actual.conPagina = Boolean(url && url !== 'about:blank');
  fs.mkdirSync(path.dirname(ARCHIVO), { recursive: true });
  fs.writeFileSync(ARCHIVO, JSON.stringify(actual, null, 2));
  avisos.emit('evento', { tipo: 'automatizacion', automatizacion: actual });
}

function contar(texto: string): void {
  if (!actual) return;
  actual.actividad = texto;
  guardar();
}

function nombreCorto(ruta: unknown): string {
  return typeof ruta === 'string' ? path.basename(ruta) : 'un archivo';
}

export function narrar(evento: any): string | null {
  if (evento?.type !== 'assistant') return null;
  for (const parte of evento.message?.content ?? []) {
    if (parte.type === 'tool_use') {
      const entrada = parte.input ?? {};
      if (parte.name === 'Write' || parte.name === 'Edit') return `Escribiendo ${nombreCorto(entrada.file_path)}`;
      if (parte.name === 'Read') return `Leyendo ${nombreCorto(entrada.file_path)}`;
      if (parte.name === 'Glob' || parte.name === 'Grep') return 'Buscando pasos y páginas que ya existen';
      if (parte.name === 'Bash') return /tsc/.test(entrada.command ?? '') ? 'Revisando los tipos' : 'Revisando que no falten pasos';
      if (String(parte.name).startsWith('mcp__playwright__')) {
        const accion = String(parte.name).replace('mcp__playwright__browser_', '');
        if (accion === 'navigate') return 'Abriendo el sistema';
        if (accion === 'snapshot') return 'Mirando la pantalla del sistema';
        if (accion === 'take_screenshot') return 'Sacando una captura para preguntarte';
        if (accion === 'click' || accion === 'type' || accion === 'fill_form' || accion === 'select_option') return 'Probando la pantalla del sistema';
        return 'Revisando el sistema';
      }
    }
    if (parte.type === 'text' && parte.text?.trim()) {
      const linea = parte.text.trim().split('\n')[0].replace(/[*`#]/g, '');
      if (/^PREGUNTA:/i.test(linea)) return 'Tengo una duda para ti';
      return linea.length > 110 ? `${linea.slice(0, 107)}…` : linea;
    }
  }
  return null;
}

export function preguntaDelTexto(texto: string): string | null {
  const linea = texto.split('\n').map((parte) => parte.trim()).reverse().find((parte) => /^PREGUNTA:/i.test(parte.replace(/[*`]/g, '')));
  return linea ? linea.replace(/[*`]/g, '').replace(/^PREGUNTA:\s*/i, '').trim() || null : null;
}

const REGLA_PREGUNTA = 'Resuelve tú lo que sea del equipo o del código (imports, tipos, localizadores, esperas, nombres parecidos de botones). Si algo no está instalado o `npx` falla, no preguntes ni lo instales: escribe la prueba y termina, Runly instala lo que falte. Antes de preguntar, mira cómo lo resuelven las pruebas que ya existen en el proyecto (ingreso, menús, carga de archivos, roles) y busca en el sistema, en las claves configuradas, en el Excel completo y en los documentos del requerimiento. Si hay una opción razonable (un dato de ejemplo del Excel, la clave del rol que corresponde, un mes con datos), úsala y dilo en tu línea final en vez de preguntar. Pregunta solo si sin la persona es imposible terminar: una clave que no está en ninguna parte o que el sistema rechaza, un permiso, o algo que el sistema no tiene. En esos casos, no adivines: saca una captura con browser_take_screenshot (sin filename: no guardes capturas ni otros archivos sueltos en el proyecto) si estás mirando el sistema y termina con una sola línea `PREGUNTA: resumen | detalle`. El resumen es el caso y el problema en 12 palabras como máximo, sin rutas, direcciones ni explicaciones. El detalle son dos frases cortas: qué falta o qué ves y qué propones. Por ejemplo `PREGUNTA: CP001: faltan el usuario y la clave. | El paso 3 pide RUN y inicio de sesión externo y la configuración no los tiene. ¿Los agregas como portal.usuario y portal.clave?`';
const DATOS_PREVIOS = 'Si falla por datos que dejó una ejecución anterior (por ejemplo, el archivo o registro ya está cargado), no preguntes: elimínalo en el sistema como indiquen los documentos o el propio sistema, solo lo que este mismo caso crea, y haz que la prueba lo limpie sola antes de empezar.';
const AHORRO = 'Gasta pocas peticiones: pide juntas las herramientas que no dependen entre sí, llena los formularios con browser_fill_form en una sola llamada y escribe todos los archivos en la misma respuesta. No releas lo que acabas de escribir ni vuelvas a mirar una pantalla que ya viste.';
const FALTAN_DATOS = 'Antes de usar el navegador o escribir, compara lo que pide el caso (usuario, clave, RUN u otro dato) con las claves de configuración, los datos de entrada, el Excel completo y las indicaciones del usuario. Si falta un dato, búscalo primero en las pruebas que ya existen, la configuración y los documentos, y prueba las claves configuradas antes de decir que no sirven. Pregunta solo si después de eso no se puede terminar. Nunca inventes nombres de claves ni escribas código a la espera de datos. Si el caso prueba un rechazo (clave o dato erróneo a propósito), ese valor no es secreto ni falta: usa el del caso o inventa uno claramente inválido y escríbelo en la prueba.';

function instruccion(caso: DatosCaso, rutaFeature: string, modulo: string, requerimiento: string): string {
  return [
    `Automatiza el caso ${caso.id} del requerimiento ${requerimiento} siguiendo CLAUDE.md.`,
    `El escenario ya existe en ${rutaFeature}: ajusta sus pasos si hace falta y conserva los tags.`,
    `Caso del Excel. Nombre: ${caso.nombre}`,
    `Pasos:\n${caso.pasos || '(sin pasos)'}`,
    `Resultado esperado:\n${caso.esperado || '(sin resultado)'}`,
    ...(caso.datos ? [
      `Datos de entrada (úsalos, no los preguntes):\n${caso.datos}`,
    ] : []),
    'Si el usuario y la clave están en los datos, los pasos, el Excel, los documentos o las indicaciones del usuario, no preguntes: úsalos para entrar y escríbelos como clave=valor en target/runly/claves-nuevas.properties (qa.usuario y qa.clave, o nombres con el mismo prefijo): Runly los agrega a config.local.properties. En el código léelos con get(); nunca los pongas en el código ni en el .feature. Los demás datos (RUT, montos, archivos) van en el escenario.',
    `Steps en src/steps/${requerimiento}/${modulo}/ y página en src/pages/${requerimiento}/${modulo}/, registrada en src/support/fixtures.ts. Reutiliza los pasos y páginas que ya existen.`,
    'Antes de escribir, recorre el caso en el sistema con el MCP de Playwright (browser_navigate, browser_snapshot, browser_click, browser_type, browser_file_upload) siguiendo los pasos y datos del Excel, y anota el rol y el texto real de cada elemento. Usa browser_snapshot para mirar (no capturas). Después escribe feature, steps y page de una vez con esos localizadores. URL en app.url de src/resources/config.properties. El usuario y la clave nunca se copian al código. Si al recorrer creas, cambias o borras datos, déjalos como estaban antes de terminar, y haz que la prueba pueda ejecutarse más de una vez.',
    ...mapaDeLaBase(RAIZ),
    ...documentosDelRequerimiento(requerimiento),
    ...instruccionDeReglas(),
    'Al terminar corre `npx bddgen` para comprobar que no falte ningún paso. No ejecutes las pruebas: las ejecuta el Automatizador. Termina con una línea corta de lo que hiciste.',
    AHORRO,
    FALTAN_DATOS,
    REGLA_PREGUNTA,
    ...notasPendientes(),
  ].join('\n\n');
}

function instruccionDeArreglo(caso: DatosCaso & { escenarios: Array<{ rutaFeature: string; error?: string }> }, requerimiento: string, arreglo: string): string[] {
  const escenario = caso.escenarios.find((item) => item.error) ?? caso.escenarios[0];
  return [
    `La prueba del caso ${caso.id} del requerimiento ${requerimiento} (${caso.nombre}) falló al ejecutarla${escenario ? `. Escenario: ${escenario.rutaFeature}` : ''}.`,
    ...(escenario?.error ? [`Error:\n${escenario.error.slice(0, 2000)}`] : []),
    `Caso del Excel. Pasos:\n${caso.pasos || '(sin pasos)'}\nResultado esperado:\n${caso.esperado || '(sin resultado)'}${caso.datos ? `\nDatos de entrada (úsalos, no los preguntes):\n${caso.datos}` : ''}`,
    `El usuario te pide para arreglarlo: ${arreglo}`,
    'Hazlo. Si es algo del sistema (borrar o cambiar datos, dejar la pantalla lista), busca cómo se hace en los documentos del requerimiento y hazlo tú en el sistema con el MCP de Playwright, tocando solo lo que pide. La URL está en app.url de src/resources/config.properties. Si el problema volvería a pasar en la próxima ejecución, deja además que la prueba lo resuelva sola. Si es del código, corrígelo. No ejecutes las pruebas: las ejecuta Runly. Termina con una línea corta de lo que hiciste.',
  ];
}

function documentosDelRequerimiento(requerimiento: string): string[] {
  prepararDocumentos(requerimiento);
  const documentos = listarDocumentos(requerimiento);
  if (documentos.length === 0) return [];
  const lista = documentos.slice(0, 60).map((nombre) => `- ${nombre}`).join('\n');
  const resto = documentos.length > 60 ? `\n… y ${documentos.length - 60} más` : '';
  return [`Documentos del requerimiento en planillas/${requerimiento}/documentos/ (requerimiento, archivos de carga y más). Cada Word o Excel tiene al lado un .txt con su contenido: búscalo con Grep y léelo; no abras archivos de datos grandes. Si un paso pide subir o usar un archivo, o falta información, búscalo ahí antes de preguntar. Esa carpeta no se sube al repositorio: si la prueba usa un archivo de ahí, cópialo ${perfilExistente() ? 'donde el proyecto guarda sus datos de prueba' : `a src/resources/archivos/${requerimiento}/`} y úsalo desde esa ruta.\n${lista}${resto}`];
}

function notasPendientes(): string[] {
  const pendientes = notas.map((nota) => `Indicación del usuario: ${nota}`);
  notas = [];
  return pendientes;
}

function registrarArchivo(caso: CasoAutomatizado, nombre: string, entrada: any): void {
  const archivo = entrada?.file_path;
  if (typeof archivo !== 'string' || !actual) return;
  const relativa = path.relative(RAIZ, path.resolve(RAIZ, archivo)).replaceAll('\\', '/');
  if (esPrivado(relativa)) return;
  if (relativa.startsWith('..')) return;
  anotarAntes(actual.requerimiento, caso.id, relativa, copias.get(caso.id)?.get(relativa) ?? null, copiadas.get(caso.id));
  const texto = String(nombre === 'Write' ? entrada.content ?? '' : entrada.new_string ?? '');
  const lineas = texto ? texto.split('\n').length : 0;
  if (!caso.archivos.includes(relativa)) caso.archivos.push(relativa);
  const previo = actual.archivos.find((tocado) => tocado.ruta === relativa);
  if (previo) {
    previo.lineas += lineas;
    previo.caso = caso.id;
  } else {
    actual.archivos.push({ ruta: relativa, caso: caso.id, lineas });
  }
  actual.codigo = [...(actual.codigo ?? []).filter((anterior) => anterior.ruta !== relativa), { ruta: relativa, texto: texto.slice(0, 4000) }].slice(-6);
  avisos.emit('evento', { tipo: 'automatizacion-codigo', ruta: relativa, nuevo: nombre === 'Write' && !previo, texto: texto.slice(0, 4000), caso: caso.id });
}

function planEnTexto(requerimiento: string): string {
  const excel = excelDelRequerimiento(requerimiento);
  if (!excel) return '';
  const destino = path.join(carpetaPrivada(RAIZ, 'plan'), `${requerimiento}.txt`);
  fs.writeFileSync(destino, textoDeHojas(excel), 'utf-8');
  return path.relative(RAIZ, destino).replace(/\\/g, '/');
}

function mostrarArchivosDelCaso(id: string, rutas: string[]): void {
  if (!actual) return;
  const propias = [...rutas, ...actual.archivos.filter((tocado) => tocado.caso === id).map((tocado) => tocado.ruta)];
  for (const relativa of [...new Set(propias)].filter((ruta) => /\.(feature|[cm]?[jt]sx?|java|py|cs)$/.test(ruta)).slice(-6)) {
    const completa = path.resolve(RAIZ, relativa);
    if (!completa.startsWith(path.resolve(RAIZ) + path.sep) || !fs.existsSync(completa)) continue;
    const texto = fs.readFileSync(completa, 'utf-8').slice(0, 4000);
    actual.codigo = [...(actual.codigo ?? []).filter((anterior) => anterior.ruta !== relativa), { ruta: relativa, texto }].slice(-6);
    avisos.emit('evento', { tipo: 'automatizacion-codigo', ruta: relativa, nuevo: false, texto, caso: id });
  }
  guardar();
}

function guardarImagen(caso: CasoAutomatizado, contenido: any[]): string | null {
  const imagen = contenido.find((parte) => parte?.type === 'image' && parte.source?.data);
  if (!imagen) return null;
  const extension = String(imagen.source.media_type ?? '').includes('png') ? 'png' : 'jpg';
  fs.mkdirSync(CARPETA_PREGUNTAS, { recursive: true });
  const nombre = `${caso.id}-${Date.now()}.${extension}`;
  fs.writeFileSync(path.join(CARPETA_PREGUNTAS, nombre), Buffer.from(imagen.source.data, 'base64'));
  return `target/ui/preguntas/${nombre}`;
}

function totalDeTokens(uso: Record<string, number | undefined>): number {
  return (uso.input_tokens ?? 0) + (uso.output_tokens ?? 0) + (uso.cache_creation_input_tokens ?? 0) + (uso.cache_read_input_tokens ?? 0);
}

function correr(comando: string[], argumentos: string[], entrada: string, caso: CasoAutomatizado): Promise<Respuesta> {
  return new Promise((resolver) => {
    const [programa, ...base] = comando;
    proceso = spawn(programa, [...base, ...argumentos], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0', [EN_VIVO]: modoVivo } });
    const respuesta: Respuesta = { sesion: null, error: null, pregunta: null, imagen: null };
    const tokensPrevios = actual?.tokens ?? 0;
    const porMensaje = new Map<string, number>();
    let resto = '';
    proceso.stdout?.on('data', (parte: Buffer) => {
      const lineas = (resto + parte.toString()).split('\n');
      resto = lineas.pop() ?? '';
      for (const linea of lineas) {
        let evento: any;
        try {
          evento = JSON.parse(linea);
        } catch {
          continue;
        }
        if (evento.type === 'system' && evento.subtype === 'init') respuesta.sesion = evento.session_id ?? respuesta.sesion;
        if (evento.type === 'assistant') {
          if (actual && evento.message?.id && evento.message.usage) {
            porMensaje.set(evento.message.id, totalDeTokens(evento.message.usage));
            actual.tokens = tokensPrevios + [...porMensaje.values()].reduce((suma, valor) => suma + valor, 0);
            guardar();
          }
          for (const pieza of evento.message?.content ?? []) {
            if (pieza.type === 'tool_use' && (pieza.name === 'Write' || pieza.name === 'Edit')) registrarArchivo(caso, pieza.name, pieza.input);
          }
        }
        if (evento.type === 'user') {
          for (const pieza of evento.message?.content ?? []) {
            const imagen = pieza.type === 'tool_result' && Array.isArray(pieza.content) ? guardarImagen(caso, pieza.content) : null;
            if (imagen && actual) {
              respuesta.imagen = imagen;
              actual.pantalla = { imagen, titulo: caso.id };
            }
          }
        }
        const cuota = cuotaDelEvento(evento);
        if (cuota && actual) {
          actual.cuota = cuota;
          guardar();
        }
        if (evento.type === 'result') {
          const uso = evento.usage ?? {};
          if (actual) {
            actual.tokens = tokensPrevios + totalDeTokens(uso);
            actual.costo += Number(evento.total_cost_usd ?? 0);
            actual.gastoMes = gastoDelMes(Number(evento.total_cost_usd ?? 0));
          }
          respuesta.sobran = sobrantesDelTexto(String(evento.result ?? ''));
          guardar();
          if (evento.is_error) respuesta.error = String(evento.result ?? evento.subtype ?? 'El asistente no pudo terminar.');
          else respuesta.pregunta = preguntaDelTexto(String(evento.result ?? ''));
        }
        const texto = narrar(evento);
        if (texto) contar(texto);
      }
    });
    let errores = '';
    proceso.stderr?.on('data', (parte: Buffer) => {
      errores = (errores + parte.toString()).slice(-2000);
    });
    proceso.on('error', (fallo) => {
      respuesta.error = fallo.message;
    });
    proceso.on('close', (codigo) => {
      proceso = null;
      if (codigo !== 0 && !respuesta.error) respuesta.error = errores.trim() || `El asistente terminó con código ${codigo}.`;
      resolver(respuesta);
    });
    proceso.stdin?.end(entrada);
  });
}

interface PasoFallido {
  numero: number;
  titulo: string;
  captura?: string;
}

export function pasosDelEscenario(eventos: string): PasoVisto[] {
  const principales = new Map<string, PasoVisto>();
  const raiz = new Map<string, string>();
  for (const linea of eventos.split('\n')) {
    let evento: any;
    try {
      evento = JSON.parse(linea);
    } catch {
      continue;
    }
    if (evento.tipo !== 'paso') continue;
    if (evento.estado === 'inicio') {
      raiz.set(evento.idPaso, evento.padre ? raiz.get(evento.padre) ?? evento.padre : evento.idPaso);
      if (!evento.padre) principales.set(evento.idPaso, { numero: principales.size + 1, titulo: evento.titulo, resultado: 'sin terminar' });
      continue;
    }
    const paso = principales.get(raiz.get(evento.idPaso) ?? evento.idPaso);
    if (!paso) continue;
    if (evento.captura) paso.captura = evento.captura;
    if (principales.has(evento.idPaso)) paso.resultado = evento.resultado;
  }
  return [...principales.values()];
}

export function pasoFallido(eventos: string): PasoFallido | null {
  const fallido = pasosDelEscenario(eventos).find((paso) => paso.resultado === 'failed');
  return fallido ? { numero: fallido.numero, titulo: fallido.titulo, captura: fallido.captura } : null;
}

function probar(id: string, comandoPruebas?: string[]): Promise<{ paso: boolean; salida: string; fallido: PasoFallido | null; pasos: PasoVisto[] }> {
  return new Promise((resolver) => {
    let salida = '';
    const escuchar = (evento: { tipo?: string; texto?: string }): void => {
      if (evento.tipo === 'consola' && evento.texto) salida = (salida + evento.texto).slice(-6000);
    };
    avisos.on('evento', escuchar);
    avisos.once('fin', (codigo: number | null) => {
      avisos.off('evento', escuchar);
      let pasos: PasoVisto[] = [];
      try {
        pasos = pasosDelEscenario(fs.readFileSync(ARCHIVO_EVENTOS, 'utf8'));
      } catch {
        pasos = [];
      }
      const fallido = codigo === 0 ? undefined : pasos.find((paso) => paso.resultado === 'failed');
      const vacia = Boolean(perfilExistente()) && sinPruebas(salida);
      if (vacia) salida += '\nError: no se encontró ninguna prueba con los tags del caso y del plan.';
      resolver({ paso: codigo === 0 && !vacia, salida, fallido: fallido ? { numero: fallido.numero, titulo: fallido.titulo, captura: fallido.captura } : null, pasos });
    });
    const perfil = perfilExistente();
    agregarClavesNuevas(RAIZ, Boolean(perfil));
    if (!perfil) ejecutar(['--tags', tagsDelCaso(id)], comandoPruebas, { [EN_VIVO]: modoVivo });
    else if (comandoPruebas) ejecutar([], comandoPruebas);
    else ejecutar([], [lineaDePrueba(perfil, id, RAIZ, actual?.requerimiento)], { PLAYWRIGHT_HTML_OUTPUT_DIR: carpetaDelReporte(id), PLAYWRIGHT_HTML_OPEN: 'never', ...entornoEnVivo() }, true);
  });
}

function tagsDelCaso(id: string): string {
  const plan = `@${actual?.requerimiento}`;
  const delCaso = escenariosEnDisco(cargarCatalogo()).filter((escenario) => escenario.tags.includes(`@${id}`));
  const mezclados = delCaso.some((escenario) => escenario.tags.includes(plan)) && delCaso.some((escenario) => !escenario.tags.includes(plan));
  return mezclados ? `@${id} and ${plan}` : `@${id}`;
}

function copiarCaptura(caso: CasoAutomatizado, captura?: string): string | undefined {
  if (!captura) return undefined;
  const origen = path.resolve(RAIZ, 'target', 'ui', captura);
  if (!fs.existsSync(origen)) return undefined;
  fs.mkdirSync(CARPETA_PREGUNTAS, { recursive: true });
  const nombre = `${caso.id}-${Date.now()}-${path.basename(origen)}`;
  fs.copyFileSync(origen, path.join(CARPETA_PREGUNTAS, nombre));
  return `target/ui/preguntas/${nombre}`;
}

function motivoDeLaFalla(salida: string): string {
  return motivoCorto(salida);
}

function argumentosDeClaude(modelo: string): string[] {
  const argumentos = ['-p', '--output-format', 'stream-json', '--verbose', '--model', modelo, '--permission-mode', 'acceptEdits',
    '--setting-sources', 'project', '--disable-slash-commands', '--tools', HERRAMIENTAS.join(','), '--allowedTools', (perfilExistente() ? PERMITIDAS_EXISTENTE : PERMITIDAS).join(','),
    '--disallowedTools', [...SIN_USO, ...VEDADOS, ...PROTEGIDOS, 'Yield'].join(',')];
  return [...argumentos, '--strict-mcp-config', '--mcp-config', mcpEnVivo ?? configuracionMcp(undefined, acceso?.ruta)];
}

function devolverALaCola(caso: CasoAutomatizado): void {
  caso.intentos = Math.max(0, caso.intentos - 1);
  caso.estado = 'pendiente';
}

async function trabajarCaso(caso: CasoAutomatizado, entradaInicial: string, opciones: Opciones, comando: string[]): Promise<string | void> {
  let entrada = entradaInicial;
  let ultimaCaptura: string | undefined;
  let ultimosPasos: PasoVisto[] | undefined;
  while (caso.intentos < INTENTOS && !detenido) {
    caso.intentos += 1;
    const escalera = caso.escalera ?? MODELOS;
    caso.modelo = escalera[Math.min(caso.intentos, escalera.length) - 1];
    caso.estado = caso.intentos === 1 ? 'escribiendo' : 'corrigiendo';
    contar(caso.intentos === 1 ? `Empezando ${caso.id}` : `Corrigiendo ${caso.id} (intento ${caso.intentos} de ${INTENTOS})`);
    const perfil = perfilExistente();
    const sesion = sesiones.get(caso.id) ?? (perfil ? undefined : ultimaSesion);
    if (!copias.has(caso.id)) {
      copiadas.set(caso.id, Date.now());
      copias.set(caso.id, tomarCopia(RAIZ));
    }
    const copia = perfil ? copias.get(caso.id)! : null;
    const respuesta = await correr(comando, [...argumentosDeClaude(caso.modelo), ...(sesion ? ['--resume', sesion] : [])], entrada, caso);
    const restaurados = copia ? restaurarPerdidas(RAIZ, copia, separarPropios(caso.archivos, (ruta) => copia.has(ruta))) : [];
    if (restaurados.length) {
      caso.archivos = caso.archivos.filter((ruta) => !restaurados.includes(ruta));
      if (actual) actual.archivos = actual.archivos.filter((tocado) => !restaurados.includes(tocado.ruta));
      contar(`Restauré ${restaurados.join(', ')}: tenía líneas cambiadas`);
    }
    anotarDespues(opciones.requerimiento, caso.id);
    if (!opciones.comandoAsistente) {
      const alTerminar = await consultarCuota(true);
      if (alTerminar && actual) actual.cuota = alTerminar;
      if (respuesta.sesion && actual) actual.sesiones = [...new Set([...(actual.sesiones ?? []), respuesta.sesion])];
      if (alTerminar && actual?.cuotaInicial) {
        const fraccion = partePropia(Date.parse(actual.inicio), new Set(actual.sesiones));
        if (fraccion !== null) actual.parte = parteDeLaCuenta(actual.cuotaInicial, alTerminar, fraccion);
      }
    }
    if (respuesta.sobran?.length) {
      const { borrados } = descartarTrabajo(opciones.requerimiento, caso.id, respuesta.sobran);
      if (borrados.length) {
        caso.archivos = caso.archivos.filter((ruta) => !borrados.includes(ruta));
        if (actual) actual.archivos = actual.archivos.filter((tocado) => !borrados.includes(tocado.ruta));
        contar(`Borré lo que sobraba: ${borrados.join(', ')}`);
      }
    }
    if (detenido) break;
    if (respuesta.sesion) {
      sesiones.set(caso.id, respuesta.sesion);
      ultimaSesion = respuesta.sesion;
    }
    if (respuesta.error) {
      devolverALaCola(caso);
      return `Claude no pudo seguir: ${respuesta.error.slice(0, 200)}`;
    }
    if (respuesta.pregunta) {
      caso.intentos -= 1;
      caso.estado = 'esperando';
      caso.pregunta = { ...partirPregunta(respuesta.pregunta), captura: respuesta.imagen ?? ultimaCaptura, pasos: ultimosPasos, pasosExcel: pasosDelExcel.get(caso.id) };
      contar(`Te dejé una pregunta sobre ${caso.id}`);
      return;
    }
    if (restaurados.length && caso.intentos < INTENTOS) {
      entrada = [`Restauré ${restaurados.join(', ')} porque borraste o cambiaste líneas que ya existían. Haz lo mismo solo agregando líneas o en archivos nuevos.`, REGLA_PREGUNTA, ...notasPendientes()].join('\n\n');
      continue;
    }
    const antes = copias.get(caso.id);
    const escritos = caso.archivos.filter((ruta) => fs.existsSync(path.join(RAIZ, ruta)))
      .map((ruta) => ({ ruta, texto: fs.readFileSync(path.join(RAIZ, ruta), 'utf-8'), antes: antes?.get(ruta)?.toString('utf-8') ?? '' }));
    const datosDelCaso = datosDelExcel.get(caso.id);
    const faltas = [...(datosDelCaso ? clavesEnElCodigo(RAIZ, escritos, { ...datosDelCaso, datos: datosDelCaso.datos ?? '' }) : []), ...incumplimientos(escritos)];
    if (faltas.length && caso.intentos < INTENTOS) {
      contar(`${caso.id} no cumple tus reglas: lo corrijo antes de probarlo`);
      entrada = [`No cumpliste las reglas del usuario:\n${faltas.slice(0, 20).join('\n')}\nCorrígelo sin ejecutar las pruebas.`, REGLA_PREGUNTA, ...notasPendientes()].join('\n\n');
      continue;
    }
    if (faltas.length) contar(`${caso.id} quedó sin cumplir una regla: ${faltas[0]}`);
    caso.estado = 'ejecutando';
    contar(`Ejecutando ${caso.id} en el navegador`);
    let resultado = await probar(caso.id, opciones.comandoPruebas);
    if (!resultado.paso && !detenido && !opciones.comandoPruebas && await reparar(resultado.salida, RAIZ, contar)) resultado = await probar(caso.id);
    if (detenido) break;
    if (perfil) anotarResultado(opciones.requerimiento, caso.id, resultado.paso ? 'pasó' : 'falló', caso.archivos, { motivo: resultado.paso ? undefined : motivoDeLaFalla(resultado.salida) });
    if (!resultado.paso && SIN_CONEXION.test(resultado.salida)) {
      devolverALaCola(caso);
      return explicarFalloDeCarga(resultado.salida);
    }
    const vista = copiarCaptura(caso, [...resultado.pasos].reverse().find((paso) => paso.captura)?.captura);
    if (vista && actual) actual.pantalla = { imagen: vista, titulo: caso.id };
    if (resultado.paso) {
      caso.estado = 'listo';
      caso.motivo = undefined;
      olvidarTrabajo(opciones.requerimiento, caso.id);
      contar(`${caso.id} pasó`);
      return;
    }
    caso.motivo = resultado.fallido ? `Paso ${resultado.fallido.numero} (${resultado.fallido.titulo}): ${motivoDeLaFalla(resultado.salida)}` : motivoDeLaFalla(resultado.salida);
    ultimaCaptura = copiarCaptura(caso, resultado.fallido?.captura ?? (perfil ? capturaDelFallo(caso.id) : undefined)) ?? ultimaCaptura;
    if (resultado.pasos.length) ultimosPasos = resultado.pasos.map((paso) => ({ ...paso, captura: copiarCaptura(caso, paso.captura) }));
    entrada = [
      `La prueba del caso ${caso.id} falló${resultado.fallido ? ` en el paso ${resultado.fallido.numero}: ${resultado.fallido.titulo}` : ''}. Salida:`,
      resultado.salida.slice(-3000),
      DATOS_PREVIOS,
      perfil ? 'Corrige la causa sin cambiar líneas que ya existían antes de este trabajo. No ejecutes las pruebas.' : 'Corrige la causa y comprueba con `npx bddgen`. No ejecutes las pruebas.',
      REGLA_PREGUNTA,
      ...notasPendientes(),
    ].join('\n\n');
  }
  if (!detenido && ultimaCaptura && caso.intentos >= INTENTOS) {
    caso.estado = 'esperando';
    caso.intentos = INTENTOS - 1;
    caso.pregunta = { texto: `${caso.id}: no pude arreglarlo solo. ${caso.motivo ?? ''} ¿Qué debería hacer?`.trim(), captura: ultimaCaptura, pasos: ultimosPasos, pasosExcel: pasosDelExcel.get(caso.id) };
    contar(`Te dejé una pregunta sobre ${caso.id}`);
    return;
  }
  caso.estado = detenido ? 'detenido' : 'fallo';
  guardar();
}

function rutaDelEscenario(datos: ReturnType<typeof casosConEstado>['casos'][number], opciones: Opciones): string {
  const existente = datos.escenarios[0]?.rutaFeature;
  if (existente) return existente;
  const { ruta, texto } = nuevoEscenarioDesdeCaso(datos, opciones.requerimiento, opciones.modulo);
  const destino = resolverRutaSegura(ruta);
  if (!fs.existsSync(destino)) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, texto, 'utf-8');
  }
  return ruta;
}

function esperarRespuesta(): Promise<void> {
  return new Promise((resolver) => {
    avisarRespuesta = () => {
      avisarRespuesta = null;
      resolver();
    };
  });
}

export async function automatizar(opciones: Opciones): Promise<Automatizacion> {
  if (actual?.enCurso) throw new ErrorDeUsuario('Ya hay una automatización en curso.', 409);
  if (ejecucionEnCurso()) throw new ErrorDeUsuario('Hay una ejecución de pruebas en curso. Espera que termine.', 409);
  const comando = opciones.comandoAsistente ?? comandoClaude();
  if (!comando) throw new ErrorDeUsuario('Claude no está instalado en este equipo.');
  const { casos } = casosConEstado(opciones.requerimiento);
  const elegidos = casos.filter((caso) => opciones.casos ? opciones.casos.includes(caso.id) : !['pasó', 'no automatizable', 'defecto conocido'].includes(caso.estado));
  if (elegidos.length === 0) throw new ErrorDeUsuario('No hay casos por automatizar: los de este Excel ya están automatizados.');
  if (!opciones.comandoAsistente) exigirRequisitos();
  detenido = false;
  notas = [];
  respuestas = [];
  sesiones.clear();
  ultimaSesion = null;
  copias.clear();
  alFallar = opciones.alFallar ?? 'pausar';
  const anterior = estadoDeAutomatizacion();
  if (anterior?.requerimiento === opciones.requerimiento) {
    const propios = new Set(creados());
    for (const tocado of anterior.archivos) {
      const sinTerminar = anterior.casos.find((caso) => caso.id === tocado.caso)?.estado !== 'listo';
      if (sinTerminar && propios.has(tocado.ruta)) anotarAntes(opciones.requerimiento, tocado.caso, tocado.ruta, null);
    }
  }
  copias.clear();
  const mismo = anterior?.requerimiento === opciones.requerimiento;
  actual = {
    requerimiento: opciones.requerimiento,
    modulo: opciones.modulo,
    casos: elegidos.map((caso) => ({ id: caso.id, nombre: caso.nombre, estado: 'pendiente', intentos: 0, archivos: [], escalera: modelosPara(caso) })),
    archivos: mismo ? anterior.archivos : [],
    codigo: mismo ? anterior.codigo : undefined,
    pantalla: mismo ? anterior.pantalla : undefined,
    enCurso: true,
    actividad: 'Preparando',
    inicio: new Date().toISOString(),
    tokens: 0,
    costo: 0,
    cuota: anterior?.cuota,
    gastoMes: gastoDelMes(),
  };
  if (!opciones.comandoAsistente) {
    const alEmpezar = await consultarCuota(true);
    if (alEmpezar) actual.cuota = actual.cuotaInicial = alEmpezar;
  }
  guardar();
  await cerrarNavegadorPropio();
  limpiarEnVivo();
  modoVivo = 'sin-ventana';
  if (!opciones.comandoAsistente && !opciones.comandoPruebas) await reparar('', RAIZ, contar);
  acceso = escribirSecretos(RAIZ);
  const vivo = { navegador: opciones.comandoAsistente ? null : await prepararNavegador() };
  try {
    return await recorrer(opciones, elegidos, comando, vivo);
  } finally {
    mcpEnVivo = null;
    fs.rmSync(acceso.ruta, { force: true });
    fs.rmSync(path.join(RAIZ, 'target', 'runly', 'plan'), { recursive: true, force: true });
    agregarClavesNuevas(RAIZ, Boolean(perfilExistente()));
    await vivo.navegador?.cerrar();
  }
}

let navegadorPropio: NavegadorDeClaude | null = null;

export async function cerrarNavegadorPropio(): Promise<void> {
  const navegador = navegadorPropio;
  navegadorPropio = null;
  await navegador?.cerrar();
}

const direccionActual = (): string => {
  const url = paginaEnVivo()?.url() ?? '';
  return url === 'about:blank' ? '' : url;
};

async function abrirParaUsar(): Promise<{ pausado: boolean; url: string }> {
  if (actual?.enCurso) {
    if (!paginaEnVivo()) throw new ErrorDeUsuario('El navegador todavía se está abriendo. Intenta de nuevo.', 409);
    if (actual.pausa) return { pausado: false, url: direccionActual() };
    pausar(true);
    return { pausado: true, url: direccionActual() };
  }
  if (!navegadorPropio) {
    limpiarEnVivo();
    navegadorPropio = await abrirNavegadorDeClaude('sin-ventana', perfilExistente()?.url);
    await navegadorPropio.revisar();
  }
  return { pausado: false, url: direccionActual() };
}

async function prepararNavegador(): Promise<NavegadorDeClaude | null> {
  try {
    const navegador = await abrirNavegadorDeClaude(modoVivo, perfilExistente()?.url);
    mcpEnVivo = configuracionMcp(navegador.endpoint, acceso?.ruta);
    return navegador;
  } catch {
    return null;
  }
}

function sinConexion(mensaje: string): string {
  const linea = mensaje.split('\n').find((parte) => /SIN CONEXIÓN/.test(parte))?.replace(/^SIN CONEXIÓN:\s*/, '');
  return linea || 'No se pudo abrir el sistema. Conéctate a la VPN y aprieta Seguir.';
}

async function recorrer(opciones: Opciones, elegidos: ReturnType<typeof casosConEstado>['casos'], comando: string[], vivo: { navegador: NavegadorDeClaude | null }): Promise<Automatizacion> {
  if (!actual) throw new Error('Sin automatización');
  const comprobar = opciones.comprobarConexion ?? (async () => {
    if (!vivo.navegador) return revisarConexion();
    const conexion = await vivo.navegador.revisar();
    if (conexion.ok || modoVivo !== 'sin-ventana' || !/\(403\)/.test(conexion.mensaje)) return conexion;
    await vivo.navegador.cerrar();
    modoVivo = 'escondida';
    vivo.navegador = await prepararNavegador();
    return vivo.navegador ? vivo.navegador.revisar() : revisarConexion();
  });
  let revisar = true;
  esperandoRed = false;
  const porId = new Map(elegidos.map((datos) => [datos.id, datos]));
  pasosDelExcel = new Map(elegidos.map((datos) => [datos.id, datos.pasos]));
  datosDelExcel = new Map(elegidos.map((datos) => [datos.id, datos]));
  const cola = [...actual.casos];
  const probarPrimero = new Set(elegidos.filter((datos) => !opciones.arreglo && datos.estado === 'sin ejecutar').map((datos) => datos.id));
  while (!detenido) {
    if (actual.pausa) {
      contar(esperandoRed ? 'Esperando la VPN: reintento solo' : 'En pausa');
      if (esperandoRed) {
        await Promise.race([esperarRespuesta(), new Promise((resolver) => setTimeout(resolver, opciones.reintentoConexion ?? 10_000))]);
        avisarRespuesta = null;
      } else {
        await esperarRespuesta();
      }
      if (detenido) break;
      if (esperandoRed && actual.pausa) {
        const conexion = await comprobar();
        if (detenido) break;
        if (conexion.ok) {
          actual.pausa = undefined;
          esperandoRed = false;
          contar('Conexión de vuelta');
        } else {
          actual.pausa = sinConexion(conexion.mensaje);
        }
        continue;
      }
      revisar = true;
      continue;
    }
    if (revisar) {
      revisar = false;
      contar('Revisando que el sistema abra');
      const conexion = await comprobar();
      if (detenido) break;
      if (!conexion.ok) {
        actual.pausa = sinConexion(conexion.mensaje);
        esperandoRed = true;
        continue;
      }
    }
    const respondida = respuestas.shift();
    if (respondida) {
      const caso = actual.casos.find((item) => item.id === respondida.id);
      if (!caso) continue;
      const pregunta = respondida.pregunta;
      if (respondida.texto === null) {
        caso.estado = 'fallo';
        caso.motivo = `Sin respuesta: ${pregunta}`;
        guardar();
        continue;
      }
      const motivo = await trabajarCaso(caso, `Respuesta del usuario a tu pregunta "${pregunta}": ${respondida.texto}\n\nSigue con el caso ${caso.id}.`, opciones, comando);
      if (motivo) pausarPor(motivo, caso, cola, probarPrimero);
      continue;
    }
    const esperando = actual.casos.find((item) => item.estado === 'esperando');
    if (esperando) {
      contar(`Esperando tu respuesta sobre ${esperando.id}`);
      await esperarRespuesta();
      continue;
    }
    const caso = cola.shift();
    if (caso) {
      const datos = porId.get(caso.id)!;
      if (probarPrimero.delete(caso.id)) {
        caso.estado = 'ejecutando';
        contar(`Probando ${caso.id}, que ya estaba escrito`);
        const previo = await probar(caso.id, opciones.comandoPruebas);
        if (detenido) break;
        if (previo.paso) {
          caso.estado = 'listo';
          olvidarTrabajo(opciones.requerimiento, caso.id);
          contar(`${caso.id} ya funcionaba`);
          continue;
        }
        if (SIN_CONEXION.test(previo.salida)) {
          caso.estado = 'pendiente';
          pausarPor(explicarFalloDeCarga(previo.salida), caso, cola, probarPrimero);
          continue;
        }
      }
      const perfil = perfilExistente();
      const pista = leerPistas(opciones.requerimiento)[caso.id];
      const falla = opciones.arreglo ? undefined : datos.escenarios.find((escenario) => escenario.error)?.error;
      const ayuda = (falla ? `\n\nLa prueba que ya existe falló la última vez. Parte de ese error en vez de reescribirla. ${DATOS_PREVIOS}\n${falla.slice(0, 1500)}` : '')
        + (pista ? `\n\nPista del usuario para este caso (síguela; búscalo en el sistema antes de preguntar):\n${pista}` : '');
      const pedido = (opciones.arreglo
        ? [...instruccionDeArreglo(datos, opciones.requerimiento, opciones.arreglo), ...(perfil ? [mapaDelProyecto(RAIZ, perfil)] : []), ...documentosDelRequerimiento(opciones.requerimiento), ...instruccionDeReglas(), AHORRO, REGLA_PREGUNTA, ...notasPendientes()].join('\n\n')
        : perfil
        ? [...instruccionExistente(perfil, datos, opciones.requerimiento), mapaDelProyecto(RAIZ, perfil), ...documentosDelRequerimiento(opciones.requerimiento), ...instruccionDeReglas(), AHORRO, FALTAN_DATOS, REGLA_PREGUNTA, ...notasPendientes()].join('\n\n')
        : instruccion(datos, rutaDelEscenario(datos, opciones), opciones.modulo, opciones.requerimiento)) + ayuda
        + instruccionDeContinuar(opciones.requerimiento, caso.id).map((texto) => `\n\n${texto}`).join('');
      mostrarArchivosDelCaso(caso.id, [...datos.escenarios.map((escenario) => `src/features/${escenario.rutaFeature}`), ...((datos as { archivos?: string[] }).archivos ?? [])]);
      const conAcceso = [pedido, ...instruccionDeAcceso(acceso?.nombres ?? [], planEnTexto(opciones.requerimiento))].join('\n\n');
      const motivo = await trabajarCaso(caso, conAcceso, opciones, comando);
      recordarEvidencia(RAIZ);
      if (motivo) {
        pausarPor(motivo, caso, cola, probarPrimero);
        continue;
      }
      mostrarArchivosDelCaso(caso.id, [...caso.archivos].sort((uno, otro) => Number(uno.endsWith('.feature')) - Number(otro.endsWith('.feature'))));
      if (caso.estado === 'fallo' && alFallar === 'pausar' && cola.length > 0) {
        actual.pausa = `${caso.id} falló: ${caso.motivo ?? 'revisa el motivo'}. ¿Sigo con los demás?`;
        contar('En pausa');
      }
      continue;
    }
    break;
  }
  for (const caso of actual.casos) {
    if (!TERMINADOS.includes(caso.estado) && caso.estado !== 'esperando') caso.estado = 'detenido';
  }
  actual.enCurso = false;
  actual.pausa = undefined;
  actual.fin = new Date().toISOString();
  actual.actividad = detenido ? 'Detenido' : 'Terminado';
  guardar();
  const terminado = actual;
  actual = null;
  return terminado;
}

function pausarPor(motivo: string, caso: CasoAutomatizado, cola: CasoAutomatizado[], probarPrimero: Set<string>): void {
  if (!actual) return;
  cola.unshift(caso);
  if (sesiones.has(caso.id) || caso.archivos.length > 0) probarPrimero.add(caso.id);
  actual.pausa = motivo;
  contar('En pausa');
}

export function pausar(pausa: boolean, nuevoAlFallar?: AlFallar): void {
  if (!actual?.enCurso) throw new ErrorDeUsuario('No hay una automatización en curso.');
  actual.pausa = pausa ? 'Pausado por ti. Termino lo que estoy haciendo y espero.' : undefined;
  esperandoRed = false;
  if (nuevoAlFallar) alFallar = nuevoAlFallar;
  contar(pausa ? 'Pauso después de este paso' : 'Sigo');
  if (!pausa) avisarRespuesta?.();
}

export function responder(id: string, texto: string | null): void {
  if (!actual?.enCurso) throw new ErrorDeUsuario('No hay una automatización en curso.');
  const caso = actual.casos.find((item) => item.id === id);
  if (caso?.estado !== 'esperando') throw new ErrorDeUsuario('Ese caso no tiene una pregunta pendiente.');
  respuestas.push({ id, texto, pregunta: caso.pregunta?.texto ?? '' });
  caso.estado = texto === null ? 'fallo' : 'escribiendo';
  caso.pregunta = undefined;
  contar(texto === null ? `Omitiste ${id}` : `Recibí tu respuesta sobre ${id}`);
  avisarRespuesta?.();
}

export function detenerAutomatizacion(): void {
  if (!actual?.enCurso) return;
  detenido = true;
  avisarRespuesta?.();
  const pid = proceso?.pid ?? ejecucionEnCurso()?.proceso.pid;
  if (!pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
  else process.kill(pid, 'SIGTERM');
}

export function registrarAutomatizacion(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/cuota', async (_pedido, res) => {
    responderJson(res, 200, { cuota: await consultarCuota() });
  });

  enrutador.ruta('GET', '/api/automatizacion', (_pedido, res) => {
    responderJson(res, 200, { automatizacion: estadoDeAutomatizacion() });
  });

  enrutador.ruta('POST', '/api/automatizacion', async ({ req }, res) => {
    const { requerimiento, modulo, casos, arreglo } = await leerJson<{ requerimiento?: string; modulo?: string; casos?: string[]; arreglo?: string }>(req);
    if (!requerimiento || !/^[\w-]+$/.test(requerimiento)) throw new ErrorDeUsuario('Falta el requerimiento.');
    const moduloLimpio = (modulo ?? '').trim() || 'general';
    if (!/^[\wáéíóúñÁÉÍÓÚÑ -]+$/.test(moduloLimpio)) throw new ErrorDeUsuario('El módulo solo puede tener letras, números y espacios.');
    let fallo: Error | null = null;
    const trabajo = automatizar({ requerimiento, modulo: moduloLimpio, casos, arreglo: arreglo?.trim().slice(0, 1000), alFallar: 'seguir' }).catch((error: Error) => {
      fallo = error;
    });
    await Promise.race([trabajo, new Promise((resolver) => setTimeout(resolver, 50))]);
    if (fallo) throw fallo;
    responderJson(res, 200, { automatizacion: estadoDeAutomatizacion() });
  });

  const tocadas = (): string[] => {
    const estado = estadoDeAutomatizacion();
    return [...(estado?.archivos ?? []), ...(estado?.codigo ?? [])].map(({ ruta }) => ruta);
  };

  enrutador.ruta('GET', '/api/automatizacion/archivo', ({ req }, res) => {
    const ruta = new URL(req.url ?? '/', 'http://local').searchParams.get('ruta') ?? '';
    responderJson(res, 200, leerParaEditar(RAIZ, ruta, tocadas()));
  });

  enrutador.ruta('PUT', '/api/automatizacion/archivo', async ({ req }, res) => {
    const { ruta, texto, huella, forzar } = await leerJson<{ ruta?: string; texto?: string; huella?: string; forzar?: boolean }>(req);
    if (!ruta || typeof texto !== 'string' || !huella) throw new ErrorDeUsuario('Falta el archivo.');
    if (proceso) throw new ErrorDeUsuario('Claude todavía está escribiendo. Guarda en unos segundos.', 409);
    const guardado = guardarEdicion(RAIZ, ruta, tocadas(), texto, huella, forzar === true);
    const enVista = actual?.codigo?.find((archivo) => archivo.ruta === ruta);
    if (enVista) enVista.texto = texto.slice(0, 4000);
    guardar();
    responderJson(res, 200, guardado);
  });

  enrutador.ruta('POST', '/api/automatizacion/nota', async ({ req }, res) => {
    const { texto } = await leerJson<{ texto?: string }>(req);
    if (!actual?.enCurso) throw new ErrorDeUsuario('No hay una automatización en curso.');
    if (!texto?.trim()) throw new ErrorDeUsuario('Escribe la indicación.');
    notas.push(texto.trim().slice(0, 1000));
    contar('Indicación recibida: la uso en el siguiente paso');
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('POST', '/api/automatizacion/respuesta', async ({ req }, res) => {
    const { caso, texto, omitir } = await leerJson<{ caso?: string; texto?: string; omitir?: boolean }>(req);
    if (!caso) throw new ErrorDeUsuario('Falta el caso.');
    if (!omitir && !texto?.trim()) throw new ErrorDeUsuario('Escribe tu respuesta.');
    responder(caso, omitir ? null : texto!.trim().slice(0, 1000));
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('POST', '/api/automatizacion/pausa', async ({ req }, res) => {
    const { pausar: pausa, alFallar: nuevo } = await leerJson<{ pausar?: boolean; alFallar?: string }>(req);
    pausar(Boolean(pausa), nuevo === 'seguir' || nuevo === 'pausar' ? nuevo : undefined);
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('POST', '/api/automatizacion/trabajo', async ({ req }, res) => {
    const { requerimiento, casos } = await leerJson<{ requerimiento?: string; casos?: unknown }>(req);
    if (!requerimiento || !/^[\w-]+$/.test(requerimiento) || !Array.isArray(casos)) throw new ErrorDeUsuario('Falta el requerimiento.');
    responderJson(res, 200, { trabajo: trabajosPendientes(requerimiento, casos.filter((id): id is string => typeof id === 'string')) });
  });

  enrutador.ruta('POST', '/api/automatizacion/descartar', async ({ req }, res) => {
    const { requerimiento, caso } = await leerJson<{ requerimiento?: string; caso?: string }>(req);
    if (!requerimiento || !/^[\w-]+$/.test(requerimiento) || !caso) throw new ErrorDeUsuario('Falta el caso.');
    const enTrabajo = actual?.enCurso && actual.casos.some((item) => item.id === caso && ['escribiendo', 'corrigiendo', 'ejecutando'].includes(item.estado));
    if (enTrabajo) throw new ErrorDeUsuario('Claude todavía está trabajando en ese caso.', 409);
    const resultado = descartarTrabajo(requerimiento, caso);
    const quitados = [...resultado.borrados, ...resultado.restaurados];
    const estado = estadoDeAutomatizacion();
    if (estado) {
      estado.archivos = estado.archivos.filter((tocado) => !quitados.includes(tocado.ruta));
      estado.codigo = estado.codigo?.filter((tocado) => !quitados.includes(tocado.ruta));
      if (actual) guardar();
      else fs.writeFileSync(ARCHIVO, JSON.stringify(estado, null, 2));
    }
    responderJson(res, 200, resultado);
  });

  enrutador.ruta('POST', '/api/navegador/abrir', async (_pedido, res) => {
    responderJson(res, 200, await abrirParaUsar());
  });

  enrutador.ruta('POST', '/api/navegador/cerrar', async ({ req }, res) => {
    const { seguir } = await leerJson<{ seguir?: boolean }>(req);
    if (seguir && actual?.enCurso) pausar(false);
    await cerrarNavegadorPropio();
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('POST', '/api/automatizacion/detener', (_pedido, res) => {
    detenerAutomatizacion();
    responderJson(res, 200, { ok: true });
  });
}
