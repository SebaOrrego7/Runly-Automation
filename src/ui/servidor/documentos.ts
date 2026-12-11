import * as fs from 'node:fs';
import * as path from 'node:path';
import { entradasZip, leerHojas } from '../../../plantilla/src/utilidades/xlsx';
import { textoDeDocx } from './formatos';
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

function dejarComoTexto(ruta: string): void {
  const extension = path.extname(ruta).toLowerCase();
  try {
    if (extension === '.docx') fs.writeFileSync(`${ruta}.txt`, textoDeDocx(fs.readFileSync(ruta)), 'utf-8');
    if (extension === '.xlsx' || extension === '.xlsm') {
      const texto = leerHojas(ruta).map((hoja) => `# ${hoja.nombre}\n${hoja.leerFilas().map((fila) => fila.celdas.map(([, valor]) => valor).join('\t')).join('\n')}`);
      fs.writeFileSync(`${ruta}.txt`, texto.join('\n\n'), 'utf-8');
    }
  } catch {
    return;
  }
}

export function prepararDocumentos(requerimiento: string): void {
  const carpeta = carpetaDeDocumentos(requerimiento);
  const existentes = new Set(listarDocumentos(requerimiento));
  for (const relativa of existentes) {
    if (/(^|\/)(~\$|\.~)/.test(relativa) || existentes.has(`${relativa}.txt`)) continue;
    dejarComoTexto(path.join(carpeta, relativa));
  }
}

export function guardarDocumento(requerimiento: string, nombre: string, contenido: Buffer): string[] {
  const limpio = path.basename(nombre.replace(/\\/g, '/'));
  if (!limpio || limpio.startsWith('.')) throw new ErrorDeUsuario('El archivo no tiene un nombre válido.');
  const carpeta = carpetaDeDocumentos(requerimiento);
  if (path.extname(limpio).toLowerCase() === '.zip') {
    const extraidos = extraerZip(contenido, carpeta);
    if (extraidos.length === 0) throw new ErrorDeUsuario('El .zip no tiene archivos.');
    for (const relativa of extraidos) dejarComoTexto(path.join(carpeta, relativa));
    return extraidos;
  }
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, limpio), contenido);
  dejarComoTexto(path.join(carpeta, limpio));
  return [limpio];
}

const sinDerivados = (nombres: string[]): string[] => nombres.filter((nombre) => !(nombre.endsWith('.txt') && nombres.includes(nombre.slice(0, -4))));

export function quitarDocumento(carpeta: string, nombre: string): void {
  const ruta = path.resolve(carpeta, nombre);
  if (!ruta.startsWith(path.resolve(carpeta) + path.sep) || !fs.existsSync(ruta) || !fs.statSync(ruta).isFile()) throw new ErrorDeUsuario('Ese documento ya no está.', 404);
  fs.rmSync(ruta);
  fs.rmSync(`${ruta}.txt`, { force: true });
}

export function registrarDocumentos(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/requerimientos/:req/documentos', ({ parametros }, res) => {
    responderJson(res, 200, { documentos: sinDerivados(listarDocumentos(parametros.req)) });
  });

  enrutador.ruta('DELETE', '/api/requerimientos/:req/documentos', ({ parametros, url }, res) => {
    quitarDocumento(carpetaDeDocumentos(parametros.req), url.searchParams.get('nombre') ?? '');
    responderJson(res, 200, { documentos: sinDerivados(listarDocumentos(parametros.req)) });
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/documentos', async ({ parametros, req }, res) => {
    const crudo = req.headers['x-nombre-archivo'];
    const nombre = decodeURIComponent((Array.isArray(crudo) ? crudo[0] : crudo) ?? 'documentos.zip');
    const agregados = guardarDocumento(parametros.req, nombre, await leerCuerpo(req, LIMITE_ZIP));
    responderJson(res, 200, { agregados: agregados.length, documentos: sinDerivados(listarDocumentos(parametros.req)) });
  });
}
