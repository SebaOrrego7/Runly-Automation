import { spawn, spawnSync } from 'node:child_process';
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

function buscarEnPath(nombre: string): string | null {
  const resultado = spawnSync(process.platform === 'win32' ? 'where' : 'which', [nombre], { encoding: 'utf8', windowsHide: true });
  const primera = resultado.status === 0 ? resultado.stdout.split(/\r?\n/).find((linea) => linea.trim()) : undefined;
  return primera?.trim() ?? null;
}

export function comandoClaude(): string[] | null {
  const local = path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude');
  const ejecutable = buscarEnPath('claude') ?? (fs.existsSync(local) ? local : null);
  if (!ejecutable) return null;
  if (/\.(cmd|bat)$/i.test(ejecutable)) {
    const carpeta = path.dirname(ejecutable);
    const cli = [path.join(carpeta, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js'), path.join(carpeta, '..', 'lib', 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js')]
      .find((ruta) => fs.existsSync(ruta));
    return cli ? [process.execPath, cli] : null;
  }
  return [ejecutable];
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

export function registrarAsistente(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/asistente', (_pedido, res) => {
    responderJson(res, 200, estadoAsistente());
  });

  enrutador.ruta('POST', '/api/asistente', async ({ req }, res) => {
    const { accion } = await leerJson<{ accion?: string }>(req);
    const comando = comandoClaude();
    if (accion === 'instalar') {
      if (comando) throw new ErrorDeUsuario('Claude ya está instalado.');
      abrirConsola('Instalar Claude', [process.platform === 'win32' ? 'npm.cmd' : 'npm', 'install', '-g', '@anthropic-ai/claude-code']);
    } else if (accion === 'iniciar') {
      if (!comando) throw new ErrorDeUsuario('Primero instala Claude.');
      abrirConsola('Iniciar sesion en Claude', [...comando, 'auth', 'login']);
    } else if (accion === 'cerrar') {
      if (!comando) throw new ErrorDeUsuario('Claude no está instalado.');
      correrClaude(comando, ['auth', 'logout']);
    } else {
      throw new ErrorDeUsuario('Acción no válida.');
    }
    responderJson(res, 200, { ok: true });
  });
}
