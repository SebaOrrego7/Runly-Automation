import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { navegadorInstalado } from '../../../plantilla/src/utilidades/navegador';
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

export function loQueFalta(equipo: Equipo = esteEquipo()): string | null {
  const faltan = [
    Number(equipo.node.split('.')[0]) < 22 ? `Node.js 22 o superior (tienes ${equipo.node}): https://nodejs.org` : '',
    equipo.hayNpm() ? '' : 'npm, que viene con Node.js: https://nodejs.org',
    (['chrome', 'msedge'] as const).some((canal) => navegadorInstalado(canal, equipo.plataforma, equipo.entorno, equipo.existe)) ? '' : 'Google Chrome o Microsoft Edge: https://www.google.com/chrome',
  ].filter(Boolean);
  return faltan.length ? `Antes de seguir instala ${faltan.join(' · ')}` : null;
}

export function exigirRequisitos(): void {
  const falta = loQueFalta();
  if (falta) throw new ErrorDeUsuario(falta, 409);
}
