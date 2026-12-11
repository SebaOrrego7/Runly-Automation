import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface PasoAllure {
  start?: number;
  stop?: number;
  name?: string;
  status?: string;
  steps?: PasoAllure[];
  attachments?: Array<{ type?: string; source?: string }>;
}

export interface ResultadoAllure extends PasoAllure {
  historyId?: string;
  fullName?: string;
  start?: number;
  stop?: number;
  labels?: Array<{ name: string; value: string }>;
}

export const carpetaDeHistorial = (raiz: string): string => path.join(raiz, 'target', 'runly', 'evidencia');

export function leerResultado(archivo: string): ResultadoAllure | null {
  try {
    return JSON.parse(fs.readFileSync(archivo, 'utf-8')) as ResultadoAllure;
  } catch {
    return null;
  }
}

function adjuntos(paso: PasoAllure): string[] {
  return [...(paso.attachments ?? []).flatMap((item) => (item.source ? [path.basename(item.source)] : [])), ...(paso.steps ?? []).flatMap(adjuntos)];
}

export function grupoDe(resultado: ResultadoAllure): string {
  const archivo = resultado.fullName?.split(' › ')[0];
  const tags = (resultado.labels ?? []).filter((etiqueta) => etiqueta.name === 'tag').map((etiqueta) => etiqueta.value).sort();
  return archivo ? `${archivo}|${tags.join(' ')}` : '';
}

function quitarAnteriores(destino: string, actuales: Set<string>, grupos: Map<string, number>): void {
  for (const nombre of fs.readdirSync(destino).filter((item) => item.endsWith('-result.json') && !actuales.has(item))) {
    const resultado = leerResultado(path.join(destino, nombre));
    if (!resultado || (resultado.stop ?? 0) >= (grupos.get(grupoDe(resultado)) ?? 0)) continue;
    for (const viejo of adjuntos(resultado)) fs.rmSync(path.join(destino, viejo), { force: true });
    fs.rmSync(path.join(destino, nombre), { force: true });
  }
}

export function recordarEvidencia(raiz: string): void {
  try {
    copiarUltimos(raiz);
  } catch (error) {
    console.error('No se pudo guardar la evidencia:', error);
  }
}

function copiarUltimos(raiz: string): void {
  const origen = path.join(raiz, 'target', 'otros', 'allure', 'resultados');
  if (!fs.existsSync(origen)) return;
  const destino = carpetaDeHistorial(raiz);
  fs.mkdirSync(destino, { recursive: true });
  const actuales = new Set<string>();
  const grupos = new Map<string, number>();
  for (const nombre of fs.readdirSync(origen)) {
    if (nombre === 'environment.properties') fs.copyFileSync(path.join(origen, nombre), path.join(destino, nombre));
    if (!nombre.endsWith('-result.json')) continue;
    const resultado = leerResultado(path.join(origen, nombre));
    if (!resultado) continue;
    const guardado = path.join(destino, `${createHash('sha1').update(resultado.historyId ?? resultado.fullName ?? nombre).digest('hex')}-result.json`);
    actuales.add(path.basename(guardado));
    const grupo = grupoDe(resultado);
    if (grupo) grupos.set(grupo, Math.min(grupos.get(grupo) ?? Infinity, resultado.stop ?? 0));
    const anterior = leerResultado(guardado);
    if (anterior && (anterior.stop ?? 0) >= (resultado.stop ?? 0)) continue;
    for (const viejo of anterior ? adjuntos(anterior) : []) fs.rmSync(path.join(destino, viejo), { force: true });
    for (const nuevo of adjuntos(resultado)) {
      if (fs.existsSync(path.join(origen, nuevo))) fs.copyFileSync(path.join(origen, nuevo), path.join(destino, nuevo));
    }
    fs.writeFileSync(guardado, JSON.stringify(resultado));
  }
  quitarAnteriores(destino, actuales, grupos);
}

const NOMBRES_AMBIENTE: Array<[string, string]> = [['URL', 'Dirección'], ['Sistema', 'Sistema'], ['Ciclo de prueba', 'Ciclo de prueba'], ['Ejecutor', 'Ejecutado por'], ['Navegador', 'Navegador'], ['Sistema operativo', 'Sistema operativo']];

export function ambienteDe(raiz: string): Array<[string, string]> {
  const archivo = path.join(carpetaDeHistorial(raiz), 'environment.properties');
  if (!fs.existsSync(archivo)) return [];
  const valores = new Map(fs.readFileSync(archivo, 'utf-8').split(/\r?\n/).filter((linea) => linea.includes('=')).map((linea) => {
    const corte = linea.indexOf('=');
    return [linea.slice(0, corte).replace(/\\ /g, ' '), linea.slice(corte + 1)] as const;
  }));
  return NOMBRES_AMBIENTE.flatMap(([clave, nombre]) => (valores.get(clave) ? [[nombre, valores.get(clave)!] as [string, string]] : []));
}

export function duracionLegible(milisegundos: number): string {
  const segundos = Math.round(milisegundos / 1000);
  return segundos < 1 ? 'menos de 1 s' : segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min ${segundos % 60} s`;
}
