import * as fs from 'node:fs';
import * as path from 'node:path';
import { leerHojas } from '../utilidades/xlsx';

const CARPETA_PLANILLAS = 'planillas';

function buscarPlanilla(): string {
  const excels = fs.existsSync(CARPETA_PLANILLAS)
    ? fs.readdirSync(CARPETA_PLANILLAS, { recursive: true, encoding: 'utf-8' })
      .filter((archivo) => /\.(xlsx|csv)$/i.test(archivo) && !path.basename(archivo).startsWith('~$') && !/[\\/]documentos[\\/]/.test(archivo))
    : [];
  if (excels.length === 1) return path.join(CARPETA_PLANILLAS, excels[0]);
  throw new Error(excels.length === 0
    ? `No hay ningún .xlsx ni .csv en la carpeta ${CARPETA_PLANILLAS}.`
    : `Hay varios Excel, indicar cuál:\n${excels.map((archivo) => path.join(CARPETA_PLANILLAS, archivo)).join('\n')}`);
}

function mostrarPlanilla(ruta: string, hojaPedida?: string): void {
  if (/\.(docx?|pdf)$/i.test(ruta)) throw new Error('Esto no es una hoja de cálculo. Un PDF se lee con Read; de un Word, extraer word/document.xml.');
  const hojas = leerHojas(ruta);
  const hoja = hojaPedida
    ? hojas.find((candidata) => candidata.nombre === hojaPedida)
    : hojas.find((candidata) => /caso|test case/i.test(candidata.nombre)) ?? (hojas.length === 1 ? hojas[0] : undefined);
  console.log(`Archivo: ${ruta}\nHojas: ${hojas.map((candidata) => candidata.nombre).join(' | ')}`);
  if (!hoja) throw new Error('No se encontró la hoja. Indicar su nombre como segundo argumento.');
  console.log(`\nHoja "${hoja.nombre}" (fila| columna=valor)`);
  for (const { numero, celdas } of hoja.leerFilas()) {
    const texto = celdas.map(([columna, valor]) => `${columna}=${valor.replace(/\s*\n\s*/g, ' / ')}`).join(' ¦ ');
    console.log(`${numero}| ${texto}`);
  }
}

try {
  const [ruta, hoja] = process.argv.slice(2);
  mostrarPlanilla(ruta ?? buscarPlanilla(), hoja);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
