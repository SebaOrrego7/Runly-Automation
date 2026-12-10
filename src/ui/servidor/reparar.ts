import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const INSTALAR = 'npm install --no-audit --no-fund';
const ESPERA = 10 * 60_000;

function instalada(raiz: string, nombre: string): boolean {
  for (let carpeta = raiz; ; carpeta = path.dirname(carpeta)) {
    if (fs.existsSync(path.join(carpeta, 'node_modules', nombre))) return true;
    if (path.dirname(carpeta) === carpeta) return false;
  }
}

const OTROS_GESTORES = ['yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'];

function faltanDependencias(raiz: string): boolean {
  if (OTROS_GESTORES.some((candado) => fs.existsSync(path.join(raiz, candado)))) return false;
  try {
    const paquete = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf-8'));
    return Object.keys({ ...paquete.dependencies, ...paquete.devDependencies }).some((nombre) => !instalada(raiz, nombre));
  } catch {
    return false;
  }
}

export function reparacionPara(salida: string, raiz: string): { aviso: string; comandos: string[] } | null {
  if (faltanDependencias(raiz)) {
    const conLock = fs.existsSync(path.join(raiz, 'package-lock.json'));
    return { aviso: 'Instalando las dependencias que faltaban', comandos: conLock ? ['npm ci --no-audit --no-fund', INSTALAR] : [INSTALAR] };
  }
  if (/Executable doesn't exist/i.test(salida)) return { aviso: 'Instalando el navegador de Playwright', comandos: ['npx --no-install playwright install chromium'] };
  return null;
}

function enTerminal(comando: string, raiz: string): Promise<boolean> {
  return new Promise((resolver) => {
    const proceso = spawn(comando, { cwd: raiz, shell: true, windowsHide: true, stdio: 'ignore', timeout: ESPERA });
    proceso.on('error', () => resolver(false));
    proceso.on('close', (codigo) => resolver(codigo === 0));
  });
}

export async function reparar(salida: string, raiz: string, avisar: (texto: string) => void, correr: (comando: string, raiz: string) => Promise<boolean> = enTerminal): Promise<boolean> {
  const reparacion = reparacionPara(salida, raiz);
  if (!reparacion) return false;
  avisar(reparacion.aviso);
  for (const comando of reparacion.comandos) {
    if (await correr(comando, raiz)) return true;
  }
  avisar('No se pudo instalar: revisa tu red');
  return false;
}
