import * as fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import * as net from 'node:net';
import * as path from 'node:path';
import type { BrowserContext, Page } from 'playwright';
import { get } from '../../../plantilla/src/config/config';
import { explicarCodigoHttp, explicarFalloDeCarga } from '../../../plantilla/src/utilidades/conexion';
import { ARCHIVO_EN_VIVO, type ModoEnVivo, opcionesDeLanzamiento, transmitir } from '../../../plantilla/src/utilidades/navegador';
import { RAIZ } from './archivos';
import { ErrorDeUsuario, type Enrutador, leerJson, responderJson } from './rutas';

const LIMITE = 'cuadro';
const clientes = new Set<ServerResponse>();
let ultimo: Buffer | null = null;
let fechaDelArchivo = 0;
let paginaActiva: Page | null = null;
const TECLAS = /^(Enter|Tab|Backspace|Delete|Escape|Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown)$/;

export type Gesto =
  | { tipo: 'clic'; x: number; y: number }
  | { tipo: 'rueda'; x: number; y: number; dy: number }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'tecla'; tecla: string }
  | { tipo: 'ir'; url: string }
  | { tipo: 'atras' };

export const paginaEnVivo = (): Page | null => paginaActiva;

async function llevarElRaton(pagina: Page, x: number, y: number): Promise<[number, number]> {
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw new ErrorDeUsuario('Ese punto queda fuera de la pantalla.');
  const vista = pagina.viewportSize() ?? { width: 1440, height: 1080 };
  const punto: [number, number] = [x * vista.width, y * vista.height];
  await pagina.mouse.move(...punto);
  return punto;
}

export async function aplicarGesto(pagina: Page, gesto: Gesto): Promise<void> {
  if (gesto.tipo === 'clic') {
    const punto = await llevarElRaton(pagina, gesto.x, gesto.y);
    await pagina.mouse.click(...punto);
  } else if (gesto.tipo === 'rueda') {
    await llevarElRaton(pagina, gesto.x, gesto.y);
    await pagina.mouse.wheel(0, Math.max(-2000, Math.min(2000, Number(gesto.dy) || 0)));
  } else if (gesto.tipo === 'texto') {
    await pagina.keyboard.insertText(String(gesto.texto).slice(0, 5000));
  } else if (gesto.tipo === 'tecla') {
    if (!TECLAS.test(gesto.tecla)) throw new ErrorDeUsuario('Esa tecla no se puede enviar.');
    await pagina.keyboard.press(gesto.tecla);
  } else if (gesto.tipo === 'ir') {
    if (!/^https?:\/\//i.test(gesto.url)) throw new ErrorDeUsuario('La dirección debe empezar con http.');
    await pagina.goto(gesto.url, { timeout: 20_000, waitUntil: 'domcontentloaded' });
  } else if (gesto.tipo === 'atras') {
    await pagina.goBack({ timeout: 20_000, waitUntil: 'domcontentloaded' });
  }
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

const ESPERA_DE_DIALOGO = 45_000;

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
  contexto.on('dialog', (dialogo) => {
    setTimeout(() => void dialogo.dismiss().catch(() => undefined), ESPERA_DE_DIALOGO).unref();
  });
  contexto.on('page', (pagina) => void seguir(pagina));
  const primera = contexto.pages()[0] ?? await contexto.newPage();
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
  enrutador.ruta('POST', '/api/navegador/gesto', async ({ req }, res) => {
    const pagina = paginaEnVivo();
    if (!pagina || pagina.isClosed()) throw new ErrorDeUsuario('El navegador no está abierto.', 409);
    await aplicarGesto(pagina, await leerJson<Gesto>(req));
    responderJson(res, 200, { ok: true });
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
