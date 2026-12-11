import * as fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import * as net from 'node:net';
import * as path from 'node:path';
import type { BrowserContext, Dialog, ElementHandle, FileChooser, Frame, Page } from 'playwright';
import { get } from '../../../plantilla/src/config/config';
import { explicarCodigoHttp, explicarFalloDeCarga } from '../../../plantilla/src/utilidades/conexion';
import { ARCHIVO_EN_VIVO, type ModoEnVivo, opcionesDeLanzamiento, transmitir } from '../../../plantilla/src/utilidades/navegador';
import { RAIZ } from './archivos';
import { ErrorDeUsuario, type Enrutador, leerCuerpo, leerJson, responderJson } from './rutas';

const LIMITE = 'cuadro';
const clientes = new Set<ServerResponse>();
let ultimo: Buffer | null = null;
let fechaDelArchivo = 0;
let paginaActiva: Page | null = null;
const TECLAS = /^(?:(?:Control\+)?(?:Shift\+)?(?:Enter|Tab|Backspace|Delete|Escape|Arrow(?:Up|Down|Left|Right)|Home|End|PageUp|PageDown)|Control\+[acxyz]|F[1-9]|F1[01])$/;
const CON_SELECTOR = ['date', 'time', 'datetime-local', 'month', 'week', 'color'];
const SIGUE_AHI = 10 * 60_000;
const ESPERA_DE_DIALOGO = 45_000;

export type Gesto =
  | { tipo: 'clic'; x: number; y: number; veces?: number; boton?: 'left' | 'right' }
  | { tipo: 'arrastrar'; x: number; y: number; x2: number; y2: number }
  | { tipo: 'mover'; x: number; y: number }
  | { tipo: 'rueda'; x: number; y: number; dy: number; dx?: number }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'tecla'; tecla: string }
  | { tipo: 'ir'; url: string }
  | { tipo: 'atras' }
  | { tipo: 'adelante' }
  | { tipo: 'recargar' }
  | { tipo: 'tamano'; ancho: number; alto: number }
  | { tipo: 'elegir'; indices: number[] }
  | { tipo: 'valor'; valor: string }
  | { tipo: 'archivo'; nombre: string; contenido: Buffer; faltan?: number }
  | { tipo: 'dialogo'; aceptar: boolean; texto?: string };

export interface Opcion {
  texto: string;
  indice: number;
  elegida: boolean;
  activa: boolean;
  grupo: string;
}

export type Control =
  | { tipo: 'lista'; opciones: Opcion[]; multiple: boolean; sugerencias?: boolean }
  | { tipo: 'valor'; entrada: string; valor: string }
  | { tipo: 'archivo'; multiple: boolean; acepta: string }
  | { tipo: 'dialogo'; clase: string; mensaje: string; valor: string };

export const paginaEnVivo = (): Page | null => paginaActiva;

interface Archivo {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

let pendiente: { elemento?: ElementHandle; elegidor?: FileChooser; sugerencias?: boolean; archivos?: Archivo[] } | null = null;
let dialogo: Dialog | null = null;
let alAbrirDialogo: (() => void) | null = null;
let ultimoGesto = 0;
let descarga = '';
const conElegidor = new WeakSet<Page>();
const medidas = new Map<Page, { width: number; height: number }>();

async function darForma(pagina: Page, ancho: number, alto: number): Promise<void> {
  if (!(ancho > 0 && alto > 0)) throw new ErrorDeUsuario('Ese tamaño no es válido.');
  const width = Math.round(Math.max(1100, Math.min(1920, ancho)));
  const height = Math.round(Math.max(500, Math.min(1440, width * alto / ancho)));
  const original = pagina.viewportSize();
  if (original && !medidas.has(pagina)) medidas.set(pagina, original);
  await pagina.setViewportSize({ width, height });
}

export function vigilarDialogos(contexto: BrowserContext): void {
  contexto.on('dialog', (abierto) => {
    dialogo = abierto;
    alAbrirDialogo?.();
    setTimeout(() => {
      if (Date.now() - ultimoGesto > SIGUE_AHI) void abierto.dismiss().catch(() => undefined);
    }, ESPERA_DE_DIALOGO).unref();
  });
}

export async function dialogoPendiente(pagina: Page): Promise<Control | null> {
  const abierto = dialogo;
  if (!abierto) return null;
  const bloqueada = await Promise.race([
    (abierto.page() ?? pagina).evaluate(() => false).catch(() => false),
    new Promise<boolean>((resolver) => setTimeout(() => resolver(true), 300)),
  ]);
  if (!bloqueada) {
    if (dialogo === abierto) dialogo = null;
    return null;
  }
  return { tipo: 'dialogo', clase: abierto.type(), mensaje: abierto.message(), valor: abierto.defaultValue() };
}

async function llevarElRaton(pagina: Page, x: number, y: number): Promise<[number, number]> {
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw new ErrorDeUsuario('Ese punto queda fuera de la pantalla.');
  const vista = pagina.viewportSize() ?? { width: 1440, height: 1080 };
  const punto: [number, number] = [x * vista.width, y * vista.height];
  await pagina.mouse.move(...punto);
  return punto;
}

async function elementoEn(pagina: Page, x: number, y: number): Promise<ElementHandle<Element> | null> {
  let marco: Frame = pagina.mainFrame();
  let punto: [number, number] = [x, y];
  for (let nivel = 0; nivel < 5; nivel++) {
    const elemento = (await marco.evaluateHandle(([px, py]) => {
      let hallado = document.elementFromPoint(px, py);
      while (hallado?.shadowRoot) {
        const interior = hallado.shadowRoot.elementFromPoint(px, py);
        if (!interior || interior === hallado) break;
        hallado = interior;
      }
      return hallado;
    }, punto)).asElement() as ElementHandle<Element> | null;
    if (!elemento) return null;
    const hijo = await elemento.contentFrame();
    if (!hijo) return elemento;
    const caja = await elemento.boundingBox();
    if (!caja) return null;
    marco = hijo;
    punto = [x - caja.x, y - caja.y];
  }
  return null;
}

async function controlEn(pagina: Page, x: number, y: number): Promise<{ elemento: ElementHandle<Element>; control: Control } | null> {
  const tocado = await elementoEn(pagina, x, y);
  const elemento = tocado && (await tocado.evaluateHandle((nodo) => nodo.closest('select, input') ?? nodo.closest('label')?.control ?? null)).asElement() as ElementHandle<Element> | null;
  if (!elemento) return null;
  const control = await elemento.evaluate((campo, conSelector): Control | null => {
    if ((campo as HTMLInputElement).disabled) return null;
    if (campo instanceof HTMLSelectElement) {
      return { tipo: 'lista', multiple: campo.multiple, opciones: Array.from(campo.options, (opcion, indice) => {
        const grupo = opcion.parentElement instanceof HTMLOptGroupElement ? opcion.parentElement : null;
        return { texto: opcion.text.trim(), indice, elegida: opcion.selected, activa: !opcion.disabled && !grupo?.disabled, grupo: grupo?.label ?? '' };
      }) };
    }
    if (!(campo instanceof HTMLInputElement)) return null;
    if (campo.type === 'file') return { tipo: 'archivo', multiple: campo.multiple, acepta: campo.accept };
    if (conSelector.includes(campo.type) && !campo.readOnly) return { tipo: 'valor', entrada: campo.type, valor: campo.value };
    if (!campo.list?.options.length) return null;
    return { tipo: 'lista', multiple: false, sugerencias: true, opciones: Array.from(campo.list.options, (opcion, indice) => ({ texto: opcion.value, indice, elegida: opcion.value === campo.value, activa: true, grupo: '' })) };
  }, CON_SELECTOR);
  return control ? { elemento, control } : null;
}

async function pulsar(pagina: Page, punto: [number, number], veces: number, boton: 'left' | 'right'): Promise<void> {
  await pagina.mouse.move(...punto);
  await pagina.mouse.down({ clickCount: veces, button: boton });
  await pagina.mouse.up({ clickCount: veces, button: boton });
}

async function clic(pagina: Page, gesto: Extract<Gesto, { tipo: 'clic' }>): Promise<Control | null> {
  const punto = await llevarElRaton(pagina, gesto.x, gesto.y);
  pendiente = null;
  const boton = gesto.boton === 'right' ? 'right' : 'left';
  const veces = Math.max(1, Math.min(3, Number(gesto.veces) || 1));
  const hallado = boton === 'left' ? await controlEn(pagina, ...punto) : null;
  if (hallado) {
    const sugerencias = hallado.control.tipo === 'lista' && hallado.control.sugerencias;
    pendiente = { elemento: hallado.elemento, sugerencias };
    if (sugerencias) await pulsar(pagina, punto, veces, boton);
    else await hallado.elemento.focus();
    return hallado.control;
  }
  if (!conElegidor.has(pagina)) {
    conElegidor.add(pagina);
    pagina.on('filechooser', (elegidor) => {
      pendiente = { elegidor };
    });
    await pagina.evaluate(() => 0);
  }
  await pulsar(pagina, punto, veces, boton);
  await new Promise((resolver) => setTimeout(resolver, 150));
  const elegidor = (pendiente as { elegidor?: FileChooser } | null)?.elegidor;
  return elegidor ? { tipo: 'archivo', multiple: elegidor.isMultiple(), acepta: '' } : null;
}

export async function soltarControl(): Promise<void> {
  ultimoGesto = 0;
  pendiente = null;
  const abierto = dialogo;
  dialogo = null;
  await abierto?.dismiss().catch(() => undefined);
  for (const [pagina, medida] of medidas) await pagina.setViewportSize(medida).catch(() => undefined);
  medidas.clear();
}

export async function aplicarGesto(pagina: Page, gesto: Gesto): Promise<Control | null> {
  ultimoGesto = Date.now();
  if (gesto.tipo === 'dialogo') {
    const abierto = dialogo;
    dialogo = null;
    if (gesto.aceptar) await abierto?.accept(gesto.texto).catch(() => undefined);
    else await abierto?.dismiss().catch(() => undefined);
    await (abierto?.page() ?? pagina).evaluate(() => 0).catch(() => undefined);
    return null;
  }
  const esperando = await dialogoPendiente(pagina);
  if (esperando) return esperando;
  const conDialogo = new Promise<null>((resolver) => {
    alAbrirDialogo = () => resolver(null);
  });
  const hecho = ejecutar(pagina, gesto);
  hecho.catch(() => undefined);
  try {
    return await Promise.race([hecho, conDialogo]) ?? await dialogoPendiente(pagina);
  } finally {
    alAbrirDialogo = null;
  }
}

async function ejecutar(pagina: Page, gesto: Exclude<Gesto, { tipo: 'dialogo' }>): Promise<Control | null> {
  if (gesto.tipo === 'clic') return clic(pagina, gesto);
  if (gesto.tipo === 'elegir' || gesto.tipo === 'valor' || gesto.tipo === 'archivo') {
    const actual = pendiente;
    pendiente = null;
    if (!actual) throw new ErrorDeUsuario('Vuelve a tocar el campo.');
    if (gesto.tipo === 'archivo') {
      const archivos = [...(actual.archivos ?? []), { name: path.basename(gesto.nombre), mimeType: 'application/octet-stream', buffer: gesto.contenido }];
      if (gesto.faltan) pendiente = { ...actual, archivos };
      else if (actual.elegidor) await actual.elegidor.setFiles(archivos);
      else await actual.elemento?.setInputFiles(archivos);
    } else if (gesto.tipo === 'valor') {
      await actual.elemento?.fill(String(gesto.valor));
    } else if (actual.sugerencias) {
      const texto = await actual.elemento?.evaluate((campo, indice) => (campo as HTMLInputElement).list?.options[indice]?.value ?? '', Number(gesto.indices[0]));
      await actual.elemento?.fill(texto ?? '');
    } else {
      await actual.elemento?.selectOption(gesto.indices.map((indice) => ({ index: Number(indice) })));
    }
  } else if (gesto.tipo === 'mover') {
    await llevarElRaton(pagina, gesto.x, gesto.y);
  } else if (gesto.tipo === 'arrastrar') {
    const fin = await llevarElRaton(pagina, gesto.x2, gesto.y2);
    await llevarElRaton(pagina, gesto.x, gesto.y);
    await pagina.mouse.down();
    await pagina.mouse.move(...fin, { steps: 12 });
    await pagina.mouse.up();
  } else if (gesto.tipo === 'rueda') {
    await llevarElRaton(pagina, gesto.x, gesto.y);
    const acotar = (valor: number): number => Math.max(-2000, Math.min(2000, Number(valor) || 0));
    await pagina.mouse.wheel(acotar(gesto.dx ?? 0), acotar(gesto.dy));
  } else if (gesto.tipo === 'texto') {
    const texto = String(gesto.texto).slice(0, 5000);
    if (texto.length <= 60) await pagina.keyboard.type(texto);
    else await pagina.keyboard.insertText(texto);
  } else if (gesto.tipo === 'tecla') {
    if (!TECLAS.test(gesto.tecla)) throw new ErrorDeUsuario('Esa tecla no se puede enviar.');
    await pagina.keyboard.press(gesto.tecla);
  } else if (gesto.tipo === 'ir') {
    if (!/^https?:\/\//i.test(gesto.url)) throw new ErrorDeUsuario('La dirección debe empezar con http.');
    await pagina.goto(gesto.url, { timeout: 20_000, waitUntil: 'domcontentloaded' });
  } else if (gesto.tipo === 'atras') {
    await pagina.goBack({ timeout: 20_000, waitUntil: 'domcontentloaded' });
  } else if (gesto.tipo === 'adelante') {
    await pagina.goForward({ timeout: 20_000, waitUntil: 'domcontentloaded' });
  } else if (gesto.tipo === 'tamano') {
    await darForma(pagina, Number(gesto.ancho), Number(gesto.alto));
  } else if (gesto.tipo === 'recargar') {
    await pagina.reload({ timeout: 20_000, waitUntil: 'domcontentloaded' });
  }
  return null;
}

function enviar(cliente: ServerResponse, cuadro: Buffer): void {
  cliente.write(`Content-Type: image/jpeg\r\nContent-Length: ${cuadro.length}\r\n\r\n`);
  cliente.write(cuadro);
  cliente.write(`\r\n--${LIMITE}\r\n`);
}

let repetir: NodeJS.Timeout | null = null;

export function publicarCuadro(cuadro: Buffer): void {
  ultimo = cuadro;
  for (const cliente of clientes) enviar(cliente, cuadro);
  if (repetir) clearTimeout(repetir);
  repetir = setTimeout(() => {
    for (const cliente of clientes) enviar(cliente, cuadro);
  }, 250);
  repetir.unref();
}

export function limpiarEnVivo(): void {
  ultimo = null;
  fs.rmSync(ARCHIVO_EN_VIVO, { force: true });
}

function leerArchivo(): void {
  if (clientes.size === 0) return;
  let fecha: number;
  try {
    fecha = fs.statSync(ARCHIVO_EN_VIVO).mtimeMs;
  } catch {
    return;
  }
  if (fecha === fechaDelArchivo) return;
  fechaDelArchivo = fecha;
  try {
    publicarCuadro(fs.readFileSync(ARCHIVO_EN_VIVO));
  } catch {
    fechaDelArchivo = 0;
  }
}

function puertoLibre(): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const servidor = net.createServer();
    servidor.once('error', rechazar);
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address() as net.AddressInfo;
      servidor.close(() => resolver(port));
    });
  });
}

export interface NavegadorDeClaude {
  endpoint: string;
  revisar: () => Promise<{ ok: boolean; mensaje: string }>;
  cerrar: () => Promise<void>;
}

export async function abrirNavegadorDeClaude(modo: ModoEnVivo, url?: string): Promise<NavegadorDeClaude> {
  const puerto = await puertoLibre();
  const opciones = opcionesDeLanzamiento(false, modo);
  const { chromium } = await import('playwright');
  const contexto: BrowserContext = await chromium.launchPersistentContext(path.join(RAIZ, 'target', 'ui', 'navegador-claude'), {
    ...opciones,
    args: [...(opciones.args ?? []), `--remote-debugging-port=${puerto}`],
    viewport: { width: 1440, height: 1080 },
    ignoreHTTPSErrors: true,
  });
  let detener: (() => Promise<void>) | null = null;
  const seguir = async (pagina: Page): Promise<void> => {
    await detener?.();
    paginaActiva = pagina;
    detener = await transmitir(pagina, publicarCuadro).catch(() => null);
    pagina.once('close', () => {
      const otra = contexto.pages().at(-1);
      if (otra) void seguir(otra);
    });
  };
  vigilarDialogos(contexto);
  const guardarDescargas = (pagina: Page): void => {
    pagina.on('download', (archivo) => {
      if (Date.now() - ultimoGesto > SIGUE_AHI) return;
      const nombre = path.basename(archivo.suggestedFilename());
      void archivo.saveAs(path.join(RAIZ, 'target', 'runly', 'descargas', nombre)).then(() => {
        descarga = `target/runly/descargas/${nombre}`;
      }, () => undefined);
    });
  };
  contexto.on('page', (pagina) => {
    guardarDescargas(pagina);
    void seguir(pagina);
  });
  const primera = contexto.pages()[0] ?? await contexto.newPage();
  for (const abierta of contexto.pages()) guardarDescargas(abierta);
  await seguir(primera);
  return {
    endpoint: `http://127.0.0.1:${puerto}`,
    revisar: async () => {
      const destino = url ?? get('app.url');
      if (!destino) return { ok: true, mensaje: '' };
      const pagina = contexto.pages().at(-1) ?? await contexto.newPage();
      let problema: string | null = null;
      for (let intento = 0; intento < 2; intento++) {
        try {
          const respuesta = await pagina.goto(destino, { timeout: 20_000, waitUntil: 'domcontentloaded' });
          problema = respuesta ? explicarCodigoHttp(respuesta.status()) : null;
          break;
        } catch (error) {
          problema = explicarFalloDeCarga(String(error));
          if (!/ERR_NETWORK_CHANGED/.test(String(error))) break;
        }
      }
      return problema ? { ok: false, mensaje: `SIN CONEXIÓN: ${problema}` } : { ok: true, mensaje: '' };
    },
    cerrar: async () => {
      await detener?.();
      if (paginaActiva?.context() === contexto) paginaActiva = null;
      await contexto.close().catch(() => undefined);
    },
  };
}

export function registrarEnVivo(enrutador: Enrutador): void {
  setInterval(leerArchivo, 120).unref();
  const abierta = (): Page => {
    const pagina = paginaEnVivo();
    if (!pagina || pagina.isClosed()) throw new ErrorDeUsuario('El navegador no está abierto.', 409);
    return pagina;
  };
  enrutador.ruta('POST', '/api/navegador/gesto', async ({ req }, res) => {
    const pagina = abierta();
    const gesto = await leerJson<Gesto>(req);
    if (gesto.tipo === 'archivo') throw new ErrorDeUsuario('Ese gesto no es válido.');
    responderJson(res, 200, { control: await aplicarGesto(pagina, gesto) });
  });
  enrutador.ruta('POST', '/api/navegador/archivo', async ({ req }, res) => {
    const pagina = abierta();
    const crudo = req.headers['x-nombre-archivo'];
    const nombre = decodeURIComponent((Array.isArray(crudo) ? crudo[0] : crudo) ?? 'archivo');
    await aplicarGesto(pagina, { tipo: 'archivo', nombre, contenido: await leerCuerpo(req), faltan: Number(req.headers['x-faltan']) || 0 });
    responderJson(res, 200, { control: null });
  });
  enrutador.ruta('GET', '/api/navegador/estado', async (_pedido, res) => {
    const pagina = abierta();
    ultimoGesto = Date.now();
    const bajada = descarga;
    descarga = '';
    responderJson(res, 200, { control: await dialogoPendiente(pagina), url: pagina.url(), descarga: bajada });
  });
  enrutador.ruta('GET', '/api/vivo', ({ req }, res) => {
    res.writeHead(200, { 'Content-Type': `multipart/x-mixed-replace; boundary=${LIMITE}`, 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`--${LIMITE}\r\n`);
    clientes.add(res);
    if (ultimo) {
      enviar(res, ultimo);
      enviar(res, ultimo);
    }
    req.on('close', () => clientes.delete(res));
  });
}
