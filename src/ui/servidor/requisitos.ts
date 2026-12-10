import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ErrorDeUsuario } from './rutas';

interface Equipo {
  plataforma: NodeJS.Platform;
  node: string;
  entorno: NodeJS.ProcessEnv;
  existe: (ruta: string) => boolean;
  hayNpm: () => boolean;
}

const esteEquipo = (): Equipo => ({
  plataforma: process.platform,
  node: process.versions.node,
  entorno: process.env,
  existe: fs.existsSync,
  hayNpm: () => spawnSync('npm --version', { shell: true, windowsHide: true, stdio: 'ignore' }).status === 0,
});

function rutasDeChrome({ plataforma, entorno }: Equipo): string[] {
  if (plataforma === 'darwin') return ['/Applications/Google Chrome.app', path.join(entorno.HOME ?? '', 'Applications/Google Chrome.app')];
  if (plataforma !== 'win32') return ['/opt/google/chrome/chrome'];
  return [entorno.ProgramFiles, entorno['ProgramFiles(x86)'], entorno.LOCALAPPDATA]
    .flatMap((base) => (base ? [path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe')] : []));
}

export function loQueFalta(equipo: Equipo = esteEquipo()): string | null {
  const faltan = [
    Number(equipo.node.split('.')[0]) < 22 ? `Node.js 22 o superior (tienes ${equipo.node}): https://nodejs.org` : '',
    equipo.hayNpm() ? '' : 'npm, que viene con Node.js: https://nodejs.org',
    rutasDeChrome(equipo).some((ruta) => equipo.existe(ruta)) ? '' : 'Google Chrome: https://www.google.com/chrome',
  ].filter(Boolean);
  return faltan.length ? `Antes de seguir instala ${faltan.join(' · ')}` : null;
}

export function exigirRequisitos(): void {
  const falta = loQueFalta();
  if (falta) throw new ErrorDeUsuario(falta, 409);
}
