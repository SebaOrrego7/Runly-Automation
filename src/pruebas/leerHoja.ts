import { entradasZip } from '../../plantilla/src/utilidades/xlsx';

export function leerHoja(excel: Buffer): string[][] {
  const xml = entradasZip(excel).get('xl/worksheets/sheet1.xml')!().toString('utf-8');
  return [...xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(([, fila]) => [...fila.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(([, texto]) => texto));
}
