import * as fs from 'node:fs';
import * as path from 'node:path';
import { entradasZip } from '../../../plantilla/src/utilidades/xlsx';
import { carpetaDelRequerimiento } from './planilla';
import { type Enrutador, ErrorDeUsuario, leerCuerpo, responderJson } from './rutas';

const LIMITE_ZIP = 500 * 1024 * 1024;

export function extraerZip(zip: Buffer, destino: string): string[] {
  let entradas: Map<string, () => Buffer>;
  try {
    entradas = entradasZip(zip);
  } catch {
    throw new ErrorDeUsuario('El archivo no es un .zip válido.');
  }
  const raiz = path.resolve(destino);
  const extraidos: string[] = [];
  for (const [nombre, leer] of entradas) {
    const relativa = nombre.replace(/\\/g, '/');
    if (relativa.endsWith('/') || path.isAbsolute(relativa) || relativa.split('/').includes('..')) continue;
    const ruta = path.resolve(raiz, relativa);
    if (!ruta.startsWith(raiz + path.sep)) continue;
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, leer());
    extraidos.push(relativa);
  }
  return extraidos;
}

export function carpetaDeDocumentos(requerimiento: string): string {
  return path.join(carpetaDelRequerimiento(requerimiento), 'documentos');
}

export function listarDocumentos(requerimiento: string): string[] {
  const carpeta = carpetaDeDocumentos(requerimiento);
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) => path.relative(carpeta, path.join(entrada.parentPath, entrada.name)).replace(/\\/g, '/'))
    .sort();
}

export function registrarDocumentos(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/requerimientos/:req/documentos', ({ parametros }, res) => {
    responderJson(res, 200, { documentos: listarDocumentos(parametros.req) });
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/documentos', async ({ parametros, req }, res) => {
    const extraidos = extraerZip(await leerCuerpo(req, LIMITE_ZIP), carpetaDeDocumentos(parametros.req));
    if (extraidos.length === 0) throw new ErrorDeUsuario('El .zip no tiene archivos.');
    responderJson(res, 200, { agregados: extraidos.length, documentos: listarDocumentos(parametros.req) });
  });
}
