import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ, rutaRelativa } from './archivos';

export interface PasoDefinido {
  patron: string;
  archivo: string;
}

const CARPETA_STEPS = path.join(RAIZ, 'src', 'steps');
const DEFINICION = /\b(?:Given|When|Then|Step)\(\s*(?:(['"`])((?:\\.|(?!\1).)*)\1|(\/(?:\\.|[^/\n])+\/[a-z]*))/g;

export function catalogoDesdeCodigo(codigo: string, archivo: string): PasoDefinido[] {
  return [...codigo.matchAll(DEFINICION)].map((coincidencia) => ({
    patron: coincidencia[3] ?? coincidencia[2].replace(/\\(.)/g, '$1'),
    archivo,
  }));
}

function archivosDeSteps(carpeta: string): string[] {
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosDeSteps(ruta);
    return /\.(ts|js)$/.test(entrada.name) ? [ruta] : [];
  });
}

export function cargarCatalogo(): PasoDefinido[] {
  return archivosDeSteps(CARPETA_STEPS)
    .flatMap((archivo) => catalogoDesdeCodigo(fs.readFileSync(archivo, 'utf-8'), rutaRelativa(archivo)))
    .sort((primero, segundo) => primero.patron.localeCompare(segundo.patron, 'es'));
}

const PARAMETROS: Record<string, string> = {
  string: `(?:"[^"]*"|'[^']*')`,
  int: '-?\\d+',
  float: '-?\\d*[.,]?\\d+',
  word: '[^\\s]+',
  '': '.*',
};

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function expresionDelPatron(patron: string): RegExp {
  const regex = /^\/(.*)\/([a-z]*)$/.exec(patron);
  if (regex) return new RegExp(regex[1], regex[2]);
  let expresion = '';
  for (const parte of patron.split(/(\{\w*\}|\([^)]*\))/)) {
    const parametro = /^\{(\w*)\}$/.exec(parte);
    const opcional = /^\(([^)]*)\)$/.exec(parte);
    if (parametro) expresion += PARAMETROS[parametro[1]] ?? '.*';
    else if (opcional) expresion += `(?:${escaparRegex(opcional[1])})?`;
    else expresion += escaparRegex(parte);
  }
  return new RegExp(`^${expresion}$`);
}

export function pasoDefinido(texto: string, catalogo: PasoDefinido[]): boolean {
  return catalogo.some((paso) => expresionDelPatron(paso.patron).test(texto.trim()));
}
