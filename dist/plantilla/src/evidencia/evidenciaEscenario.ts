import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Registro } from './pdfBase';
import type { ResultadoEscenario } from './pdfFeatureReport';

export const CARPETA_EVIDENCIA = path.join('target', 'otros', 'evidencia');
export const ARCHIVO_EVIDENCIA = 'escenario.json';

export interface DatosDelEscenario {
  rutaFeature: string;
  navegador: string;
}

export interface EvidenciaGuardada extends DatosDelEscenario {
  escenario: ResultadoEscenario;
}

interface PasoGuardado extends Omit<Registro, 'captura' | 'hora'> {
  captura: string | null;
  hora: string;
}

export function directorioEvidencia(idTest: string, reintento: number, carpeta: string = CARPETA_EVIDENCIA): string {
  return path.resolve(carpeta, `${idTest}-${reintento}`);
}

export function guardarEvidencia(directorio: string, escenario: ResultadoEscenario, datos: DatosDelEscenario): string {
  fs.mkdirSync(directorio, { recursive: true });
  const pasos: PasoGuardado[] = escenario.pasos.map((paso) => {
    let captura: string | null = null;
    if (paso.captura) {
      captura = `paso-${paso.index}.jpg`;
      fs.writeFileSync(path.join(directorio, captura), paso.captura);
    }
    return { ...paso, captura, hora: paso.hora.toISOString() };
  });
  const rutaJson = path.join(directorio, ARCHIVO_EVIDENCIA);
  fs.writeFileSync(rutaJson, JSON.stringify({
    ...datos,
    nombre: escenario.nombre,
    inicio: escenario.inicio.toISOString(),
    fin: escenario.fin.toISOString(),
    pasos,
  }), 'utf-8');
  return rutaJson;
}

export function leerEvidencia(rutaJson: string): EvidenciaGuardada {
  const directorio = path.dirname(rutaJson);
  const guardado = JSON.parse(fs.readFileSync(rutaJson, 'utf-8')) as DatosDelEscenario & {
    nombre: string; inicio: string; fin: string; pasos: PasoGuardado[];
  };
  return {
    rutaFeature: guardado.rutaFeature,
    navegador: guardado.navegador,
    escenario: {
      nombre: guardado.nombre,
      inicio: new Date(guardado.inicio),
      fin: new Date(guardado.fin),
      pasos: guardado.pasos.map((paso) => ({
        ...paso,
        captura: paso.captura ? fs.readFileSync(path.join(directorio, paso.captura)) : null,
        hora: new Date(paso.hora),
      })),
    },
  };
}
