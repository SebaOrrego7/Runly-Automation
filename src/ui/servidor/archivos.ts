import * as path from 'node:path';

export const RAIZ = process.cwd();
const CARPETAS_PERMITIDAS = ['planillas', path.join('src', 'features'), 'target'].map((carpeta) => path.resolve(RAIZ, carpeta));

export class RutaNoPermitida extends Error {
  constructor(ruta: string) {
    super(`Ruta no permitida: ${ruta}`);
  }
}

export function estaDentro(carpeta: string, ruta: string): boolean {
  const relativa = path.relative(carpeta, ruta);
  return relativa === '' || (!relativa.startsWith('..') && !path.isAbsolute(relativa));
}

export function resolverRutaSegura(relativa: string): string {
  if (path.isAbsolute(relativa) || /^[a-zA-Z]:/.test(relativa) || relativa.startsWith('/')) {
    throw new RutaNoPermitida(relativa);
  }
  const absoluta = path.resolve(RAIZ, relativa.split('\\').join('/'));
  if (!CARPETAS_PERMITIDAS.some((carpeta) => estaDentro(carpeta, absoluta))) throw new RutaNoPermitida(relativa);
  return absoluta;
}

export function rutaRelativa(absoluta: string): string {
  return path.relative(RAIZ, absoluta).split(path.sep).join('/');
}
