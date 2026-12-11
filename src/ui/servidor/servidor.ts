import { lanzarEnSegundoPlano } from './lanzar';
import { cerrarAbiertos } from './cerrar';
import { actualizarAhora, buscarVersionNueva } from './actualizar';
import { revisarArgumentos } from './argumentos';
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import * as path from 'node:path';
import { estaDentro, RAIZ } from './archivos';
import { avisos, ejecucionEnCurso, pestanasAbiertas, registrarEjecucion } from './ejecucion';
import { registrarAprender } from './aprender';
import { registrarMonedas } from './monedas';
import { registrarReglas } from './reglas';
import { registrarNavegadorElegido } from './navegadorElegido';
import { registrarDocumentacion } from './documentacion';
import { cancelarAcceso, registrarAsistente } from './asistente';
import { registrarAyudante } from './ayudante';
import { automatizacionEnCurso, cerrarNavegadorPropio, estadoDeAutomatizacion, registrarAutomatizacion } from './automatizacion';
import { registrarDocumentos } from './documentos';
import { registrarFormatos } from './formatos';
import { registrarEnVivo } from './enVivo';
import { registrarEvidencias } from './evidencias';
import { registrarFeatures } from './features';
import { copiarPlantilla, DIR_PLANTILLA } from './plantilla';
import { registrarProyecto } from './proyecto';
import { registrarRequerimientos } from './requerimientos';
import { ocultarDeGit } from './secretos';
import { Enrutador, ErrorDeUsuario, responderError, responderJson } from './rutas';

const PUERTO_PREDETERMINADO = 4321;
const ESPERA_SIN_PESTANAS = 60_000;
const ESPERA_INICIAL = 120_000;
export const ARCHIVO_SERVIDOR = path.join(RAIZ, 'target', 'ui', 'servidor.json');

export function debeApagarse(estado: { pestanas: number; ejecutando: boolean; sinPestanasDesde: number; ahora: number }): boolean {
  return estado.pestanas === 0 && !estado.ejecutando && estado.ahora - estado.sinPestanasDesde > ESPERA_SIN_PESTANAS;
}

function apagarSinPestanas(cerrar: () => Promise<void>): void {
  let sinPestanasDesde = Date.now() + ESPERA_INICIAL - ESPERA_SIN_PESTANAS;
  setInterval(() => {
    const ahora = Date.now();
    const pestanas = pestanasAbiertas();
    if (pestanas > 0) sinPestanasDesde = ahora;
    if (!debeApagarse({ pestanas, ejecutando: Boolean(ejecucionEnCurso()) || automatizacionEnCurso(), sinPestanasDesde, ahora })) return;
    fs.rmSync(ARCHIVO_SERVIDOR, { force: true });
    void cerrar().finally(() => process.exit(0));
  }, 5_000);
}

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.doc': 'application/msword',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const DIR_WEB = fs.existsSync(path.join(__dirname, 'web', 'index.html')) ? path.join(__dirname, 'web') : path.join(__dirname, '..', 'web');

const ESTATICOS: Array<[prefijo: string, carpeta: string]> = [
  ['/iconos/', path.join(RAIZ, 'node_modules', 'lucide-static', 'icons')],
  ['/fuentes/geist/', path.join(RAIZ, 'node_modules', '@fontsource', 'geist', 'files')],
  ['/fuentes/geist-mono/', path.join(RAIZ, 'node_modules', '@fontsource', 'geist-mono', 'files')],
  ['/fuentes/funnel-display/', path.join(RAIZ, 'node_modules', '@fontsource', 'funnel-display', 'files')],
  ['/target/', path.join(RAIZ, 'target')],
  ['/', DIR_WEB],
];

const POLITICA_PANTALLA = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const POLITICA_DOCUMENTO = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";
const PRIVADOS = ['runly/plan', 'runly/secretos', 'runly/claves-nuevas', 'ui/navegador-claude', 'ui/servidor'];

function rutaReal(ruta: string): string {
  return fs.existsSync(ruta) ? fs.realpathSync.native(ruta) : ruta;
}

function politicaDe(pathname: string): Record<string, string> {
  if (/^\/target\/runly\/documentacion\//i.test(pathname)) return { 'Content-Security-Policy': POLITICA_DOCUMENTO };
  return /^\/target\//i.test(pathname) ? {} : { 'Content-Security-Policy': POLITICA_PANTALLA };
}

function enviarArchivo(res: ServerResponse, ruta: string, pathname: string): boolean {
  if (!fs.existsSync(ruta) || !fs.statSync(ruta).isFile()) return false;
  res.writeHead(200, {
    ...politicaDe(pathname),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Type': TIPOS[path.extname(ruta).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(ruta).pipe(res);
  return true;
}

function servirEstatico(res: ServerResponse, pathname: string): boolean {
  let decodificado: string;
  try {
    decodificado = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  for (const [prefijo, carpeta] of ESTATICOS) {
    if (!decodificado.startsWith(prefijo)) continue;
    const relativa = decodificado.slice(prefijo.length) || 'index.html';
    const ruta = path.resolve(carpeta, relativa);
    if (prefijo === '/target/' && PRIVADOS.some((privado) => path.relative(rutaReal(carpeta), rutaReal(ruta)).replaceAll('\\', '/').toLowerCase().startsWith(privado))) return false;
    if (estaDentro(carpeta, ruta) && enviarArchivo(res, ruta, decodificado)) return true;
  }
  return false;
}

export function pedidoPropio(host: string | undefined, origen: string | undefined, puerto: number): boolean {
  const propios = [`127.0.0.1:${puerto}`, `localhost:${puerto}`];
  if (!host || !propios.includes(host)) return false;
  return !origen || propios.some((propio) => origen === `http://${propio}`);
}

function crearEnrutador(): Enrutador {
  const enrutador = new Enrutador();
  enrutador.ruta('GET', '/api/salud', (_pedido, res) => responderJson(res, 200, { ok: true, pid: process.pid }));
  enrutador.ruta('POST', '/api/apagar', (_pedido, res) => {
    if (ejecucionEnCurso() || automatizacionEnCurso()) throw new ErrorDeUsuario('Detén lo que está corriendo antes de cerrar Runly.', 409);
    res.once('finish', () => avisos.emit('apagar'));
    responderJson(res, 200, { ok: true });
  });
  registrarProyecto(enrutador);
  registrarRequerimientos(enrutador);
  registrarFeatures(enrutador);
  registrarEjecucion(enrutador);
  registrarEvidencias(enrutador);
  registrarAsistente(enrutador, estadoDeAutomatizacion);
  registrarAutomatizacion(enrutador);
  registrarEnVivo(enrutador);
  registrarDocumentos(enrutador);
  registrarFormatos(enrutador);
  registrarAprender(enrutador);
  registrarMonedas(enrutador);
  registrarReglas(enrutador);
  registrarNavegadorElegido(enrutador);
  registrarDocumentacion(enrutador);
  registrarAyudante(enrutador);
  return enrutador;
}

function escuchar(servidor: Server, puerto: number): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const alFallar = (error: NodeJS.ErrnoException): void => {
      servidor.off('listening', alEscuchar);
      rechazar(error);
    };
    const alEscuchar = (): void => {
      servidor.off('error', alFallar);
      const direccion = servidor.address();
      resolver(typeof direccion === 'object' && direccion ? direccion.port : puerto);
    };
    servidor.once('error', alFallar);
    servidor.once('listening', alEscuchar);
    servidor.listen(puerto, '127.0.0.1');
  });
}

export async function iniciarServidor(puerto: number = PUERTO_PREDETERMINADO): Promise<{ puerto: number; cerrar(): Promise<void> }> {
  const enrutador = crearEnrutador();
  let puertoFinal = puerto;
  const servidor = createServer((req, res) => {
    if (!pedidoPropio(req.headers.host, req.headers.origin, puertoFinal)) {
      return responderJson(res, 403, { error: 'Solo se aceptan pedidos del propio automatizador.' });
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    void enrutador.manejar(req, res, url).then((atendido) => {
      if (atendido) return;
      if (url.pathname.startsWith('/api/')) return responderJson(res, 404, { error: 'No existe la ruta.' });
      if (req.method === 'GET' && servirEstatico(res, url.pathname)) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
    }).catch((error: unknown) => responderError(res, error));
  });
  for (let intento = 0; ; intento++) {
    try {
      puertoFinal = await escuchar(servidor, puerto === 0 ? 0 : puerto + intento);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || intento >= 20) throw error;
    }
  }
  return {
    puerto: puertoFinal,
    cerrar: () => new Promise((resolver) => {
      servidor.closeAllConnections();
      servidor.close(() => resolver());
    }),
  };
}

async function consultar<T>(puerto: number, ruta: string): Promise<T | null> {
  try {
    return await (await fetch(`http://127.0.0.1:${puerto}${ruta}`, { signal: AbortSignal.timeout(2000) })).json() as T;
  } catch {
    return null;
  }
}

async function relevarAnterior(): Promise<{ puerto: number; ocupado: boolean } | null> {
  let anterior: { puerto: number; pid: number };
  try {
    anterior = JSON.parse(fs.readFileSync(ARCHIVO_SERVIDOR, 'utf8'));
  } catch {
    return null;
  }
  const salud = await consultar<{ ok?: boolean; pid?: number }>(anterior.puerto, '/api/salud');
  if (!salud?.ok || (salud.pid && salud.pid !== anterior.pid)) return null;
  const estado = await consultar<{ automatizacion?: { enCurso?: boolean } }>(anterior.puerto, '/api/automatizacion');
  if (estado?.automatizacion?.enCurso) return { puerto: anterior.puerto, ocupado: true };
  try {
    process.kill(anterior.pid);
  } catch {
    return null;
  }
  for (let intento = 0; intento < 50 && await consultar(anterior.puerto, '/api/salud'); intento++) await new Promise((resolver) => setTimeout(resolver, 100));
  return { puerto: anterior.puerto, ocupado: false };
}

function abrirEnNavegador(url: string): void {
  const comando = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const argumentos = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  spawn(comando, argumentos, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

function versionDeRunly(): string {
  for (const ruta of ['..', path.join('..', '..', '..')]) {
    try {
      return String(JSON.parse(fs.readFileSync(path.join(__dirname, ruta, 'package.json'), 'utf-8')).version);
    } catch {
      continue;
    }
  }
  return 'desconocida';
}

const rechazo = require.main === module ? revisarArgumentos(process.argv.slice(2), versionDeRunly()) : null;

if (rechazo) {
  console.log(rechazo.texto);
  process.exitCode = rechazo.codigo;
} else if (require.main === module && process.argv.includes('--plantilla')) {
  const { copiados, omitidos, instalar } = copiarPlantilla(DIR_PLANTILLA, RAIZ);
  console.log(`Plantilla lista: ${copiados.length} archivos nuevos, ${omitidos.length} ya existían (no se tocaron).`);
  console.log(instalar ? 'Falta instalar: npm install' : 'Las dependencias ya estaban en package.json.');
} else if (require.main === module) {
  void arrancar();
}

async function cerrarDesdeTerminal(): Promise<void> {
  const indice = process.argv.indexOf('--puerto');
  const puertos = indice > 0 ? [Number(process.argv[indice + 1])] : Array.from({ length: 20 }, (_, numero) => PUERTO_PREDETERMINADO + numero);
  const { cerrados, ocupados } = await cerrarAbiertos(puertos, process.argv.includes('--forzar'));
  for (const { puerto, carpeta } of cerrados) console.log(`Cerrado: http://127.0.0.1:${puerto}/ (${carpeta})`);
  for (const { puerto, carpeta } of ocupados) console.log(`Sigue abierto porque está automatizando: http://127.0.0.1:${puerto}/ (${carpeta}). Para cerrarlo igual: --forzar`);
  if (!cerrados.length && !ocupados.length) console.log('No hay ningún Runly abierto.');
}

async function arrancar(): Promise<void> {
  if (process.argv.includes('--actualizar')) {
    console.log(actualizarAhora(process.argv[1]));
    return;
  }
  if (process.argv.includes('--cerrar')) return cerrarDesdeTerminal();
  if (!process.argv.includes('--sin-actualizar') && !process.env.RUNLY_SIN_ACTUALIZAR) {
    const nueva = await buscarVersionNueva(process.argv[1]).catch(() => null);
    if (nueva) {
      process.exitCode = spawnSync(process.execPath, [nueva, ...process.argv.slice(2), '--sin-actualizar'], { stdio: 'inherit', windowsHide: true }).status ?? 1;
      return;
    }
  }
  if (process.argv.includes('--lanzar')) {
    console.log(await lanzarEnSegundoPlano(process.argv[1], process.argv.slice(2).filter((argumento) => argumento !== '--lanzar'), process.cwd()));
    return;
  }
  const indicePuerto = process.argv.indexOf('--puerto');
  const pedido = indicePuerto > 0 ? Number(process.argv[indicePuerto + 1]) : PUERTO_PREDETERMINADO;
  relevarAnterior().then((anterior) => {
    if (!anterior?.ocupado) return iniciarServidor(anterior?.puerto ?? pedido);
    console.log(`Runly ya está abierto en http://127.0.0.1:${anterior.puerto}/ y está automatizando, así que no lo reinicié. Para cerrarlo: /runly:cerrar`);
    return null;
  }).then((abierto) => {
    if (!abierto) return;
    const { puerto, cerrar } = abierto;
    const url = `http://127.0.0.1:${puerto}/`;
    avisos.once('apagar', () => {
      cancelarAcceso();
      if (process.argv.includes('--oculto')) fs.rmSync(ARCHIVO_SERVIDOR, { force: true });
      void cerrarNavegadorPropio().then(cerrar).finally(() => process.exit(0));
    });
    if (process.argv.includes('--oculto')) {
      avisos.once('reiniciar', () => void cerrar().then(() => {
        const registro = fs.openSync(path.join(path.dirname(ARCHIVO_SERVIDOR), 'servidor.log'), 'a');
        const guion = process.argv[1];
        spawn(process.execPath, [...(guion.endsWith('.ts') ? ['--import', 'tsx'] : []), guion, '--oculto', '--sin-abrir', '--sin-actualizar', '--puerto', String(puerto)], {
          cwd: RAIZ, detached: true, windowsHide: true, stdio: ['ignore', registro, registro],
        }).unref();
        process.exit(0);
      }));
      ocultarDeGit(RAIZ);
      fs.writeFileSync(ARCHIVO_SERVIDOR, JSON.stringify({ puerto, pid: process.pid }));
      apagarSinPestanas(cerrar);
    }
    console.log(`Runly abierto en ${url}`);
    console.log(process.argv.includes('--oculto') ? 'Se apaga solo un minuto después de cerrar sus pestañas.' : 'Cierra esta ventana (o Ctrl+C) para apagarlo.');
    const ruta = process.argv[process.argv.indexOf('--ruta') + 1] ?? '';
    if (!process.argv.includes('--sin-abrir')) abrirEnNavegador(process.argv.includes('--ruta') && /^#\/[\w/?=-]*$/.test(ruta) ? url + ruta : url);
  }).catch((error) => {
    console.error('No se pudo iniciar el automatizador:', error);
    process.exitCode = 1;
  });
}
