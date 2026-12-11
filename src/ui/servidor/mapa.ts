import * as fs from 'node:fs';
import * as path from 'node:path';
import { catalogoDesdeCodigo } from './catalogo';

const CARPETAS = ['src/steps', 'src/pages', 'src/support'];
const LIMITE = 2000;

function codigoEn(raiz: string, carpeta: string): string[] {
  const completa = path.join(raiz, carpeta);
  if (!fs.existsSync(completa)) return [];
  return fs.readdirSync(completa, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = `${carpeta}/${entrada.name}`;
    if (entrada.isDirectory()) return codigoEn(raiz, ruta);
    return /\.[jt]s$/.test(entrada.name) ? [ruta] : [];
  });
}

function recortar(lineas: string[]): string {
  const dentro: string[] = [];
  let largo = 0;
  for (const linea of lineas) {
    largo += linea.length + 1;
    if (largo > LIMITE) return [...dentro, `… y ${lineas.length - dentro.length} líneas más: búscalas con Grep`].join('\n');
    dentro.push(linea);
  }
  return dentro.join('\n');
}

export function mapaDeLaBase(raiz: string): string[] {
  const archivos = CARPETAS.flatMap((carpeta) => codigoEn(raiz, carpeta));
  if (archivos.length === 0) return [];
  const pasos = archivos.flatMap((ruta) => {
    const patrones = catalogoDesdeCodigo(fs.readFileSync(path.join(raiz, ruta), 'utf-8'), ruta).map(({ patron }) => `'${patron}'`);
    return patrones.length ? [`${ruta}: ${patrones.join(' | ')}`] : [];
  });
  return [`Mapa del proyecto, ya revisado: no listes carpetas ni uses Glob sobre todo el proyecto; abre solo lo que vayas a usar o cambiar.\nArchivos:\n${recortar(archivos)}${pasos.length ? `\nPasos ya definidos:\n${recortar(pasos)}` : ''}`];
}
