import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

export interface EstadoAsistente {
  instalado: boolean;
  version: string;
  sesion: boolean;
  cuenta: string;
  plan: string;
}

function buscarEnPath(nombre: string): string[] {
  const resultado = spawnSync(process.platform === 'win32' ? 'where' : 'which', [nombre], { encoding: 'utf8', windowsHide: true });
  return resultado.status === 0 ? resultado.stdout.split(/\r?\n/).map((linea) => linea.trim()).filter(Boolean) : [];
}

export function elegirClaude(rutas: string[], plataforma: NodeJS.Platform = process.platform): string[] | null {
  for (const ruta of rutas) {
    if (plataforma !== 'win32' || /\.exe$/i.test(ruta)) return [ruta];
    const paquete = path.join(path.dirname(ruta), 'node_modules', '@anthropic-ai', 'claude-code');
    const programa = path.join(paquete, 'bin', 'claude.exe');
    if (fs.existsSync(programa)) return [programa];
    const cli = path.join(paquete, 'cli.js');
    if (fs.existsSync(cli)) return [process.execPath, cli];
  }
  return null;
}

export function comandoClaude(): string[] | null {
  const local = path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude');
  return elegirClaude([...buscarEnPath('claude'), ...(fs.existsSync(local) ? [local] : [])]);
}

function correrClaude(comando: string[], argumentos: string[]): { ok: boolean; salida: string } {
  const [programa, ...base] = comando;
  const resultado = spawnSync(programa, [...base, ...argumentos], { encoding: 'utf8', windowsHide: true, timeout: 20_000 });
  return { ok: resultado.status === 0, salida: resultado.stdout ?? '' };
}

export function estadoAsistente(): EstadoAsistente {
  const comando = comandoClaude();
  if (!comando) return { instalado: false, version: '', sesion: false, cuenta: '', plan: '' };
  const version = correrClaude(comando, ['--version']).salida.trim().split(' ')[0] ?? '';
  try {
    const estado = JSON.parse(correrClaude(comando, ['auth', 'status', '--json']).salida) as { loggedIn?: boolean; email?: string; planTier?: string; subscriptionType?: string };
    return { instalado: true, version, sesion: Boolean(estado.loggedIn), cuenta: estado.email ?? '', plan: estado.planTier ?? estado.subscriptionType ?? '' };
  } catch {
    return { instalado: true, version, sesion: false, cuenta: '', plan: '' };
  }
}

function abrirConsola(titulo: string, comando: string[]): void {
  if (process.platform === 'win32') {
    const linea = comando.map((parte) => (/\s/.test(parte) ? `"${parte}"` : parte)).join(' ');
    spawn('cmd', ['/c', 'start', `"${titulo}"`, 'cmd', '/k', linea], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
    return;
  }
  spawn(comando[0], comando.slice(1), { detached: true, stdio: 'ignore' }).unref();
}

const ENLACE = /https:\/\/(?:[\w-]+\.)*(?:claude\.ai|claude\.com|anthropic\.com)\/\S+/;
const SIN_ACCESO = { acceso: '', enlace: '' };
let acceso: { proceso: ChildProcess; acceso: 'esperando' | 'listo' | 'fallo'; enlace: string; privada?: boolean } | null = null;

export function estadoDelAcceso(): { acceso: string; enlace: string; privada?: boolean } {
  return acceso ? { acceso: acceso.acceso, enlace: acceso.enlace, ...(acceso.privada ? { privada: true } : {}) } : SIN_ACCESO;
}

export function navegadorPrivado(plataforma: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, existe: (ruta: string) => boolean = fs.existsSync): string[] | null {
  if (plataforma === 'win32') {
    const carpetas = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter((carpeta): carpeta is string => Boolean(carpeta));
    for (const [programa, modo] of [['Google\\Chrome\\Application\\chrome.exe', '--incognito'], ['Microsoft\\Edge\\Application\\msedge.exe', '--inprivate']]) {
      const ruta = carpetas.map((carpeta) => path.win32.join(carpeta, programa)).find(existe);
      if (ruta) return [ruta, modo];
    }
    return null;
  }
  if (plataforma === 'darwin') {
    return existe('/Applications/Google Chrome.app') ? ['open', '-na', 'Google Chrome', '--args', '--incognito'] : null;
  }
  const ruta = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existe);
  return ruta ? [ruta, '--incognito'] : null;
}

function abridorPrivado(): ((enlace: string) => boolean) | undefined {
  const navegador = navegadorPrivado();
  if (!navegador) return undefined;
  const [programa, ...argumentos] = navegador;
  return (enlace) => {
    spawn(programa, [...argumentos, enlace], { detached: true, stdio: 'ignore' }).on('error', () => undefined).unref();
    return true;
  };
}

export function cancelarAcceso(): void {
  acceso?.proceso.kill();
  acceso = null;
}

export function iniciarAcceso([programa, ...base]: string[], abrirAparte?: (enlace: string) => boolean): Promise<void> {
  cancelarAcceso();
  return new Promise((resolver) => {
    const proceso = spawn(programa, [...base, 'auth', 'login'], { windowsHide: true, timeout: 10 * 60_000, env: abrirAparte ? { ...process.env, BROWSER: process.execPath } : process.env });
    const este: NonNullable<typeof acceso> = { proceso, acceso: 'esperando', enlace: '' };
    acceso = este;
    const espera = setTimeout(resolver, 8_000);
    const listo = (): void => {
      clearTimeout(espera);
      resolver();
    };
    let salida = '';
    const leer = (parte: Buffer): void => {
      salida = (salida + parte.toString()).slice(-4000);
      const enlace = ENLACE.exec(salida)?.[0];
      if (!enlace || este.enlace) return;
      este.enlace = enlace;
      este.privada = abrirAparte?.(enlace);
      listo();
    };
    proceso.stdout?.on('data', leer);
    proceso.stderr?.on('data', leer);
    proceso.stdin?.on('error', () => undefined);
    proceso.on('error', () => {
      este.acceso = 'fallo';
      listo();
    });
    proceso.on('close', (codigo) => {
      este.acceso = codigo === 0 ? 'listo' : 'fallo';
      listo();
    });
  });
}

export function entregarCodigo(codigo: string): void {
  if (!/^[\w#=.~-]{8,2000}$/.test(codigo)) throw new ErrorDeUsuario('Ese código no parece válido: cópialo completo.');
  if (acceso?.acceso !== 'esperando') throw new ErrorDeUsuario('No hay un inicio de sesión esperando. Vuelve a empezar.', 409);
  acceso.proceso.stdin?.write(`${codigo}\n`);
}

export function puedeCambiarCuenta(automatizacion: { enCurso?: boolean; pausa?: string } | null | undefined): boolean {
  return !automatizacion?.enCurso || Boolean(automatizacion.pausa);
}

export function registrarAsistente(enrutador: Enrutador, automatizacion: () => Parameters<typeof puedeCambiarCuenta>[0] = () => null): void {
  enrutador.ruta('GET', '/api/asistente', (_pedido, res) => {
    responderJson(res, 200, { ...estadoAsistente(), ...estadoDelAcceso() });
  });

  enrutador.ruta('POST', '/api/asistente', async ({ req }, res) => {
    const { accion, codigo, otra } = await leerJson<{ accion?: string; codigo?: string; otra?: boolean }>(req);
    const comando = comandoClaude();
    if ((accion === 'iniciar' || accion === 'cerrar') && !puedeCambiarCuenta(automatizacion())) throw new ErrorDeUsuario('Claude está trabajando: pausa o detén la automatización antes de cambiar de cuenta.', 409);
    if (accion === 'instalar') {
      if (comando) throw new ErrorDeUsuario('Claude ya está instalado.');
      abrirConsola('Instalar Claude', [process.platform === 'win32' ? 'npm.cmd' : 'npm', 'install', '-g', '@anthropic-ai/claude-code']);
    } else if (accion === 'iniciar') {
      if (!comando) throw new ErrorDeUsuario('Primero instala Claude.');
      await iniciarAcceso(comando, otra ? abridorPrivado() : undefined);
    } else if (accion === 'codigo') {
      entregarCodigo(String(codigo ?? '').trim());
    } else if (accion === 'cancelar') {
      cancelarAcceso();
    } else if (accion === 'cerrar') {
      if (!comando) throw new ErrorDeUsuario('Claude no está instalado.');
      cancelarAcceso();
      correrClaude(comando, ['auth', 'logout']);
    } else {
      throw new ErrorDeUsuario('Acción no válida.');
    }
    responderJson(res, 200, { ok: true });
  });
}
