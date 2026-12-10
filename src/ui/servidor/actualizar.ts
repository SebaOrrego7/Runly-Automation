import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { comandoClaude } from './asistente';

const PUBLICADA = 'https://raw.githubusercontent.com/SebaOrrego7/Runly-Automation/main/.claude-plugin/plugin.json';
const INSTALADO = /^(.*[\\/]plugins[\\/]cache[\\/]runly[\\/]runly)[\\/](\d+\.\d+\.\d+)[\\/]dist[\\/]runly\.cjs$/;
const VERSION = /^\d+\.\d+\.\d+$/;

export function esMasNueva(candidata: string, actual: string): boolean {
  if (!VERSION.test(candidata)) return false;
  const otra = actual.split('.').map(Number);
  const diferencia = candidata.split('.').map((parte, indice) => Number(parte) - otra[indice]).find((valor) => valor !== 0);
  return (diferencia ?? 0) > 0;
}

async function versionPublicada(): Promise<string> {
  try {
    const respuesta = await fetch(PUBLICADA, { signal: AbortSignal.timeout(3000) });
    return respuesta.ok ? String((await respuesta.json() as { version?: string }).version ?? '') : '';
  } catch {
    return '';
  }
}

function conClaude(argumentos: string[]): boolean {
  const comando = comandoClaude();
  if (!comando) return false;
  const [programa, ...base] = comando;
  return spawnSync(programa, [...base, ...argumentos], { stdio: 'ignore', windowsHide: true, timeout: 90_000 }).status === 0;
}

function masRecienteInstalada(carpeta: string, actual: string): string {
  return fs.readdirSync(carpeta)
    .filter((version) => fs.existsSync(path.join(carpeta, version, 'dist', 'runly.cjs')))
    .reduce((mayor, version) => (esMasNueva(version, mayor) ? version : mayor), actual);
}

export function actualizarAhora(guion: string, ejecutar = conClaude): string {
  if (!ejecutar(['plugin', 'marketplace', 'update', 'runly']) || !ejecutar(['plugin', 'update', 'runly@runly'])) {
    return 'No se pudo actualizar desde aquí. Escribe en Claude Code: /plugin marketplace update runly y luego /plugin update runly@runly.';
  }
  const instalado = INSTALADO.exec(guion);
  return instalado ? `Runly quedó en la versión ${masRecienteInstalada(instalado[1], instalado[2])}.` : 'Runly quedó actualizado.';
}

export async function buscarVersionNueva(guion: string, publicada = versionPublicada, ejecutar = conClaude): Promise<string | null> {
  const instalado = INSTALADO.exec(guion);
  if (!instalado) return null;
  const [, carpeta, actual] = instalado;
  const remota = await publicada();
  if (esMasNueva(remota, masRecienteInstalada(carpeta, actual))) {
    console.log(`Actualizando Runly a la versión ${remota}…`);
    if (!ejecutar(['plugin', 'marketplace', 'update', 'runly']) || !ejecutar(['plugin', 'update', 'runly@runly'])) {
      console.log('No se pudo actualizar. Sigo con la versión instalada.');
    }
  }
  const elegida = masRecienteInstalada(carpeta, actual);
  return elegida === actual ? null : path.join(carpeta, elegida, 'dist', 'runly.cjs');
}
