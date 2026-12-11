import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import * as path from 'node:path';
import { RAIZ, resolverRutaSegura } from './archivos';
import { CARPETA_FEATURES } from './escenarios';
import { explicarCodigoHttp, explicarFalloDeCarga } from '../../../plantilla/src/utilidades/conexion';
import { perfilExistente } from './existente';
import { recordarEvidencia } from './historialEvidencia';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';
import { variablesDelProyecto } from './secretos';

export class EjecucionEnCurso extends Error {
  constructor() {
    super('Ya hay una ejecución en curso. Espera que termine o detenla.');
  }
}

export interface Ejecucion {
  proceso: ChildProcess;
  argumentos: string[];
  inicio: string;
}

export const ARCHIVO_EVENTOS = path.join(RAIZ, 'target', 'ui', 'ejecucion.ndjson');
const COMANDO_PRUEBAS = [process.execPath, path.join(RAIZ, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(RAIZ, 'src', 'scripts', 'ejecutar.ts')];

export const avisos = new EventEmitter();
avisos.setMaxListeners(0);
let actual: Ejecucion | null = null;

export function ejecucionEnCurso(): Ejecucion | null {
  return actual;
}

export function ejecutar(argumentos: string[], comando: string[] = COMANDO_PRUEBAS, entorno: Record<string, string> = {}, consola = false): Ejecucion {
  if (actual) throw new EjecucionEnCurso();
  const [programa, ...base] = comando;
  const proceso = spawn(programa, [...base, ...argumentos], {
    cwd: RAIZ, env: { ...variablesDelProyecto(RAIZ), ...process.env, FORCE_COLOR: '0', ...entorno }, windowsHide: true, shell: consola, detached: consola && process.platform !== 'win32',
  });
  const ejecucion: Ejecucion = { proceso, argumentos, inicio: new Date().toISOString() };
  actual = ejecucion;
  const reenviar = (parte: Buffer): void => {
    avisos.emit('evento', { tipo: 'consola', texto: parte.toString() });
  };
  proceso.stdout?.on('data', reenviar);
  proceso.stderr?.on('data', reenviar);
  const terminar = (codigo: number | null): void => {
    if (actual !== ejecucion) return;
    actual = null;
    avisos.emit('evento', { tipo: 'proceso', estado: 'fin', codigo });
    recordarEvidencia(RAIZ);
    avisos.emit('fin', codigo);
  };
  proceso.on('close', terminar);
  proceso.on('error', (error) => {
    avisos.emit('evento', { tipo: 'consola', texto: `${error.message}\n` });
    terminar(1);
  });
  avisos.emit('evento', { tipo: 'proceso', estado: 'inicio', argumentos, inicio: ejecucion.inicio });
  return ejecucion;
}

export function detener(): void {
  const proceso = actual?.proceso;
  if (!proceso?.pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(proceso.pid), '/T', '/F'], { windowsHide: true });
  else if (proceso.spawnargs[0] === '/bin/sh') process.kill(-proceso.pid, 'SIGTERM');
  else proceso.kill('SIGTERM');
}

export function esperarFin(): Promise<void> {
  return actual ? new Promise((resolver) => avisos.once('fin', () => resolver())) : Promise.resolve();
}

function argumentosDelPedido(pedido: { tags?: string; ruta?: string; headless?: boolean }): string[] {
  const argumentos: string[] = [];
  if (pedido.tags?.trim()) argumentos.push('--tags', pedido.tags.trim());
  if (pedido.ruta) {
    const absoluta = resolverRutaSegura(pedido.ruta);
    const relativa = path.relative(CARPETA_FEATURES, absoluta);
    if (relativa.startsWith('..') || path.isAbsolute(relativa) || !absoluta.endsWith('.feature')) {
      throw new ErrorDeUsuario('Solo se ejecutan archivos .feature de src/features.');
    }
    argumentos.push(`src/features/${relativa.split(path.sep).join('/')}`);
  }
  if (pedido.headless) argumentos.push('--headless');
  return argumentos;
}

class SeguidorDeEventos {
  private posicion = 0;
  private creado = 0;
  private resto = '';

  constructor(private readonly alLeer: (evento: Record<string, unknown>) => void) {
    setInterval(() => this.leer(), 400).unref();
  }

  private leer(): void {
    let estado: fs.Stats;
    try {
      estado = fs.statSync(ARCHIVO_EVENTOS);
    } catch {
      return;
    }
    if (estado.birthtimeMs !== this.creado || estado.size < this.posicion) {
      this.creado = estado.birthtimeMs;
      this.posicion = 0;
      this.resto = '';
    }
    if (estado.size === this.posicion) return;
    const descriptor = fs.openSync(ARCHIVO_EVENTOS, 'r');
    const datos = Buffer.alloc(estado.size - this.posicion);
    fs.readSync(descriptor, datos, 0, datos.length, this.posicion);
    fs.closeSync(descriptor);
    this.posicion = estado.size;
    const lineas = (this.resto + datos.toString('utf-8')).split('\n');
    this.resto = lineas.pop() ?? '';
    for (const linea of lineas) {
      try {
        this.alLeer(JSON.parse(linea));
      } catch {
        continue;
      }
    }
  }
}

function eventosAnteriores(): Record<string, unknown>[] {
  if (!fs.existsSync(ARCHIVO_EVENTOS)) return [];
  return fs.readFileSync(ARCHIVO_EVENTOS, 'utf-8').split('\n').flatMap((linea) => {
    try {
      return linea ? [JSON.parse(linea)] : [];
    } catch {
      return [];
    }
  });
}

export async function revisarConexion(): Promise<{ ok: boolean; mensaje: string; url?: string; sinUrl?: boolean }> {
  const perfil = perfilExistente();
  if (perfil) return revisarUrl(perfil.url);
  return new Promise((resolver) => {
    const proceso = spawn(process.execPath, [COMANDO_PRUEBAS[1], path.join(RAIZ, 'src', 'scripts', 'revisarConexion.ts')], {
      cwd: RAIZ, env: { ...process.env, FORCE_COLOR: '0' }, windowsHide: true,
    });
    let salida = '';
    proceso.stdout.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.stderr.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.on('close', (codigo) => resolver({ ok: codigo === 0, mensaje: salida.trim() }));
  });
}

async function revisarUrl(url: string): Promise<{ ok: boolean; mensaje: string; url?: string; sinUrl?: boolean }> {
  if (!url) return { ok: true, sinUrl: true, mensaje: 'Sin URL configurada.' };
  try {
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    const problema = explicarCodigoHttp(respuesta.status);
    return problema ? { ok: false, url, mensaje: `SIN CONEXIÓN: ${problema}` } : { ok: true, url, mensaje: 'Conectado.' };
  } catch (error) {
    return { ok: false, url, mensaje: `SIN CONEXIÓN: ${explicarFalloDeCarga(String((error as Error).cause ?? error))}` };
  }
}

const clientes = new Set<ServerResponse>();

export function pestanasAbiertas(): number {
  return clientes.size;
}

export function registrarEjecucion(enrutador: Enrutador): void {
  const difundir = (evento: Record<string, unknown>): void => {
    const linea = `data: ${JSON.stringify(evento)}\n\n`;
    for (const cliente of clientes) cliente.write(linea);
  };
  new SeguidorDeEventos(difundir);
  avisos.on('evento', difundir);
  setInterval(() => {
    for (const cliente of clientes) cliente.write(': latido\n\n');
  }, 15_000).unref();

  enrutador.ruta('GET', '/api/eventos', ({ req }, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ tipo: 'historial', eventos: eventosAnteriores(), ejecutando: Boolean(actual) })}\n\n`);
    clientes.add(res);
    req.on('close', () => clientes.delete(res));
  });

  enrutador.ruta('POST', '/api/ejecutar', async ({ req }, res) => {
    const argumentos = argumentosDelPedido(await leerJson(req));
    if (actual) throw new ErrorDeUsuario(new EjecucionEnCurso().message, 409);
    try {
      fs.rmSync(ARCHIVO_EVENTOS, { force: true });
      const ejecucion = ejecutar(argumentos);
      responderJson(res, 200, { argumentos, inicio: ejecucion.inicio });
    } catch (error) {
      if (error instanceof EjecucionEnCurso) throw new ErrorDeUsuario(error.message, 409);
      throw error;
    }
  });

  enrutador.ruta('POST', '/api/detener', (_pedido, res) => {
    detener();
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('GET', '/api/conexion', async (_pedido, res) => {
    responderJson(res, 200, await revisarConexion());
  });
}
