import * as fs from 'node:fs';
import * as path from 'node:path';

const RECURSOS = path.resolve(process.cwd(), 'src', 'resources');

// Prioridad: variable de entorno (QA_USUARIO) > config.local.properties > config.properties.
export function get(key: string): string;
export function get(key: string, porDefecto: string): string;
export function get(key: string, porDefecto?: string): string {
  const nombreEnv = key.toUpperCase().replace(/\./g, '_');
  const PROPERTIES = cargar('config.properties');
  const PROPERTIES_LOCALES = cargar('config.local.properties');
  const valor = [process.env[nombreEnv], PROPERTIES_LOCALES.get(key), PROPERTIES.get(key)]
    .find((v) => !estaVacio(v));
  if (valor !== undefined) return valor.trim();
  if (porDefecto !== undefined) return porDefecto;
  throw new Error(`La propiedad '${key}' no está definida. Definirla en config.local.properties `
    + `o como variable de entorno ${nombreEnv}`);
}

function estaVacio(valor: string | undefined): boolean {
  return valor === undefined || valor.trim() === '';
}

function cargar(archivo: string): Map<string, string> {
  const propiedades = new Map<string, string>();
  const ruta = path.join(RECURSOS, archivo);
  if (!fs.existsSync(ruta)) return propiedades;
  for (const linea of fs.readFileSync(ruta, 'utf-8').split(/\r?\n/)) {
    const limpia = linea.trim();
    if (limpia === '' || limpia.startsWith('#') || limpia.startsWith('!')) continue;
    const separador = limpia.indexOf('=');
    if (separador < 0) continue;
    propiedades.set(limpia.slice(0, separador).trim(), limpia.slice(separador + 1).trim());
  }
  return propiedades;
}

export const DIR_RESULTADOS_ALLURE = 'target/otros/allure/resultados';
