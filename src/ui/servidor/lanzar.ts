import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

export function problemaDeNode(version: string): string {
  return Number(version.split('.')[0]) >= 22 ? '' : `Runly necesita Node 22 o superior y tienes ${version}. Instala Node LTS desde https://nodejs.org, abre una terminal nueva y escribe /runly.`;
}

export function carpetaDeTrabajo(raiz: string): string {
  const interior = path.join(raiz, 'automatizacion');
  try {
    const { tipo } = JSON.parse(fs.readFileSync(path.join(raiz, 'runly.json'), 'utf-8')) as { tipo?: string };
    return tipo === 'subcarpeta' && fs.existsSync(interior) ? interior : raiz;
  } catch {
    return raiz;
  }
}

function leer(ruta: string): string {
  try {
    return fs.readFileSync(ruta, 'utf-8');
  } catch {
    return '';
  }
}

export async function lanzarEnSegundoPlano(guion: string, argumentos: string[], raiz: string): Promise<string> {
  const problema = problemaDeNode(process.versions.node);
  if (problema) return problema;
  const carpeta = carpetaDeTrabajo(raiz);
  const registro = path.join(carpeta, 'target', 'ui', 'servidor.log');
  fs.mkdirSync(path.dirname(registro), { recursive: true });
  const salida = fs.openSync(registro, 'w');
  const hijo = spawn(process.execPath, [...(guion.endsWith('.ts') ? ['--import', 'tsx'] : []), guion, ...argumentos, '--oculto', '--sin-actualizar'], {
    cwd: carpeta, detached: true, windowsHide: true, stdio: ['ignore', salida, salida],
  });
  let termino = false;
  hijo.once('exit', () => { termino = true; });
  hijo.unref();
  for (let limite = Date.now() + 20_000; Date.now() < limite && !termino;) {
    try {
      const { puerto, pid } = JSON.parse(leer(path.join(carpeta, 'target', 'ui', 'servidor.json'))) as { puerto: number; pid: number };
      if (pid === hijo.pid) return `Runly abierto en http://127.0.0.1:${puerto}/ (${carpeta})`;
    } catch {
      termino = false;
    }
    await new Promise((resolver) => setTimeout(resolver, 100));
  }
  return leer(registro).trim().slice(-600) || 'Runly no alcanzó a abrir. Prueba de nuevo con /runly.';
}
