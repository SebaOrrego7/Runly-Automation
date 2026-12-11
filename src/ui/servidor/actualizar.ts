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

let motivo = '';

function conClaude(argumentos: string[]): boolean {
  const comando = comandoClaude();
  if (!comando) {
    motivo = 'no encontré Claude Code';
    return false;
  }
  const [programa, ...base] = comando;
  const resultado = spawnSync(programa, [...base, ...argumentos], { encoding: 'utf8', windowsHide: true, timeout: 90_000 });
  if (resultado.status === 0) return true;
  const salida = `${resultado.stdout ?? ''}${resultado.stderr ?? ''}`;
  motivo = /[^\n]*(error|denied|fatal)[^\n]*/i.exec(salida)?.[0].trim().slice(-200) ?? resultado.error?.message ?? '';
  return false;
}

function actualizarPlugin(ejecutar: (argumentos: string[]) => boolean): boolean {
  const conReintentos = (argumentos: string[]): boolean => [1, 2, 3].some(() => ejecutar(argumentos));
  return conReintentos(['plugin', 'marketplace', 'update', 'runly']) && conReintentos(['plugin', 'update', 'runly@runly']);
}

function masRecienteInstalada(carpeta: string, actual: string): string {
  return fs.readdirSync(carpeta)
    .filter((version) => fs.existsSync(path.join(carpeta, version, 'dist', 'runly.cjs')))
    .reduce((mayor, version) => (esMasNueva(version, mayor) ? version : mayor), actual);
}

export function actualizarAhora(guion: string, ejecutar = conClaude): string {
  if (!actualizarPlugin(ejecutar)) {
    return `No se pudo actualizar desde aquí${motivo ? ` (${motivo})` : ''}. Escribe en Claude Code: /plugin marketplace update runly y luego /plugin update runly@runly.`;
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
    if (!actualizarPlugin(ejecutar)) console.log(`No se pudo actualizar${motivo ? ` (${motivo})` : ''}. Sigo con la versión instalada.`);
  }
  const elegida = masRecienteInstalada(carpeta, actual);
  return elegida === actual ? null : path.join(carpeta, elegida, 'dist', 'runly.cjs');
}
