import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { pasoDefinido, type PasoDefinido } from './catalogo';
import { analizarFeature, type EscenarioEditable, type FeatureEditable, type Paso } from './gherkin';
import type { EscenarioEnDisco, EstadoUi } from './planilla';

export const CARPETA_FEATURES = path.join(RAIZ, 'src', 'features');
export const ARCHIVO_ESTADO = path.join(RAIZ, 'target', 'ui', 'estado.json');

function archivosFeature(carpeta: string): string[] {
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosFeature(ruta);
    return entrada.name.endsWith('.feature') ? [ruta] : [];
  });
}

function conEjemplos(texto: string, escenario: EscenarioEditable): string {
  const ejemplos = escenario.ejemplos;
  if (!ejemplos || ejemplos.filas.length === 0) return texto;
  return texto.replace(/<([^>]+)>/g, (original, nombre: string) => {
    const indice = ejemplos.encabezados.indexOf(nombre);
    return indice >= 0 ? ejemplos.filas[0][indice] ?? original : original;
  });
}

export function pasosSinDefinir(feature: FeatureEditable, catalogo: PasoDefinido[]): string[] {
  const faltantes = new Set<string>();
  const revisar = (pasos: Paso[], escenario?: EscenarioEditable): void => {
    for (const paso of pasos) {
      const texto = escenario ? conEjemplos(paso.texto, escenario) : paso.texto;
      if (!pasoDefinido(texto, catalogo)) faltantes.add(paso.texto);
    }
  };
  revisar(feature.antecedentes ?? []);
  for (const escenario of feature.escenarios) revisar(escenario.pasos, escenario);
  return [...faltantes];
}

export function rutaDelFeatureEnDisco(absoluta: string): string {
  return path.relative(CARPETA_FEATURES, absoluta).split(path.sep).join('/');
}

export function escenariosEnDisco(catalogo: PasoDefinido[], subcarpeta = ''): EscenarioEnDisco[] {
  return archivosFeature(path.join(CARPETA_FEATURES, subcarpeta)).flatMap((archivo) => {
    const { feature } = analizarFeature(fs.readFileSync(archivo, 'utf-8'));
    const antecedentesSinDefinir = pasosSinDefinir({ ...feature, escenarios: [] }, catalogo).length;
    return feature.escenarios.map((escenario) => ({
      rutaFeature: rutaDelFeatureEnDisco(archivo),
      titulo: escenario.nombre,
      esquema: Boolean(escenario.ejemplos),
      tags: [...feature.tags, ...escenario.tags],
      pasosSinDefinir: antecedentesSinDefinir
        + pasosSinDefinir({ ...feature, antecedentes: [], escenarios: [escenario] }, catalogo).length,
    }));
  });
}

export function leerEstado(): EstadoUi {
  try {
    return JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf-8')) as EstadoUi;
  } catch {
    return {};
  }
}
