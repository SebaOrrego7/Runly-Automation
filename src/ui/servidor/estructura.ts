import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { nuevoEscenarioDesdeCaso, type Estructura } from './gherkin';
import type { CasoExcel } from './planilla';

export type { Estructura } from './gherkin';

export function estructuraDelProyecto(raiz: string = RAIZ): Estructura {
  const carpetasDe = (ruta: string): string[] => {
    try {
      return fs.readdirSync(ruta, { withFileTypes: true }).filter((entrada) => entrada.isDirectory()).map((entrada) => entrada.name);
    } catch {
      return [];
    }
  };
  const planes = new Set(carpetasDe(path.join(raiz, 'planillas')));
  return carpetasDe(path.join(raiz, 'src', 'features')).some((carpeta) => planes.has(carpeta)) ? 'planes' : 'modulos';
}

export function nuevoEscenario(caso: CasoExcel, requerimiento: string, modulo: string, raiz: string = RAIZ): { ruta: string; texto: string } {
  const estructura = estructuraDelProyecto(raiz);
  const delOtroPlan = (ruta: string): boolean => {
    try {
      return !new RegExp(`@${requerimiento}(\\s|$)`, 'i').test(fs.readFileSync(path.join(raiz, ruta), 'utf-8'));
    } catch {
      return false;
    }
  };
  return nuevoEscenarioDesdeCaso(caso, requerimiento, modulo, estructura, delOtroPlan);
}
