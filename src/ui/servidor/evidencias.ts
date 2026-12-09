import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ, rutaRelativa } from './archivos';
import { type Enrutador, responderJson } from './rutas';

const CARPETA_PDF = path.join(RAIZ, 'target', 'evidencias-pdf');
const CARPETA_TRAZAS = path.join(RAIZ, 'target', 'trazas');

function archivosCon(carpeta: string, condicion: (nombre: string) => boolean): string[] {
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosCon(ruta, condicion);
    return condicion(entrada.name) ? [ruta] : [];
  });
}

function describir(ruta: string) {
  return {
    ruta: rutaRelativa(ruta),
    nombre: path.basename(ruta),
    carpeta: path.relative(CARPETA_PDF, path.dirname(ruta)).split(path.sep).join('/'),
    fecha: fs.statSync(ruta).mtime.toISOString(),
  };
}

export function registrarEvidencias(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/evidencias', (_pedido, res) => {
    const pdfs = archivosCon(CARPETA_PDF, (nombre) => nombre.endsWith('.pdf')).map(describir)
      .sort((primero, segundo) => segundo.fecha.localeCompare(primero.fecha));
    const trazas = archivosCon(CARPETA_TRAZAS, (nombre) => nombre === 'trace.zip').map((ruta) => ({
      ruta: rutaRelativa(ruta),
      escenario: path.basename(path.dirname(ruta)),
      fecha: fs.statSync(ruta).mtime.toISOString(),
    }));
    responderJson(res, 200, {
      pdfs,
      trazas,
      allure: fs.existsSync(path.join(RAIZ, 'target', 'Reporte-Allure.html')),
      playwright: fs.existsSync(path.join(RAIZ, 'target', 'otros', 'playwright-report', 'index.html')),
    });
  });
}
