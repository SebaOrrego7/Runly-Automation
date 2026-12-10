import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { creados, estadosDeCasos, idSeguro, olvidarBorrados } from './existente';
import { archivosDelProyecto } from './perfil';

interface Cambio {
  antes: string | null;
  despues?: string;
}

export interface Descarte {
  borrados: string[];
  restaurados: string[];
  conservados: string[];
}

const DE_CODIGO = /\.(ts|tsx|js|jsx|mjs|cjs|feature|java|py|cs|json|csv)$/i;

const carpeta = (requerimiento: string) => path.join(RAIZ, 'target', 'runly', 'trabajo', idSeguro(requerimiento));
const registro = (requerimiento: string, id: string) => path.join(carpeta(requerimiento), `${idSeguro(id)}.json`);

function leer(archivo: string): Record<string, Cambio> {
  try {
    return JSON.parse(fs.readFileSync(archivo, 'utf-8'));
  } catch {
    return {};
  }
}

function escribir(requerimiento: string, id: string, trabajo: Record<string, Cambio>): void {
  fs.mkdirSync(carpeta(requerimiento), { recursive: true });
  fs.writeFileSync(registro(requerimiento, id), JSON.stringify(trabajo));
}

function huella(ruta: string): string | undefined {
  const completa = path.join(RAIZ, ruta);
  return fs.existsSync(completa) ? crypto.createHash('sha1').update(fs.readFileSync(completa)).digest('hex') : undefined;
}

export function anotarAntes(requerimiento: string, id: string, ruta: string, antes: Buffer | null, desde = 0): void {
  if (!DE_CODIGO.test(ruta)) return;
  const completa = path.join(RAIZ, ruta);
  if (!antes && desde && fs.existsSync(completa) && fs.statSync(completa).birthtimeMs < desde) return;
  const trabajo = leer(registro(requerimiento, id));
  if (trabajo[ruta]) return;
  trabajo[ruta] = { antes: antes ? antes.toString('base64') : null };
  escribir(requerimiento, id, trabajo);
}

export function anotarDespues(requerimiento: string, id: string): void {
  const trabajo = leer(registro(requerimiento, id));
  if (!Object.keys(trabajo).length) return;
  for (const [ruta, cambio] of Object.entries(trabajo)) cambio.despues = huella(ruta);
  escribir(requerimiento, id, trabajo);
}

export function olvidarTrabajo(requerimiento: string, id: string): void {
  fs.rmSync(registro(requerimiento, id), { force: true });
}

function usadosPorOtros(requerimiento: string, id: string): Set<string> {
  const usados = new Set<string>();
  for (const [otro, estado] of Object.entries(estadosDeCasos(requerimiento))) {
    if (otro !== id && estado.resultado === 'pasó') (estado.archivos ?? []).forEach((ruta) => usados.add(ruta));
  }
  if (fs.existsSync(carpeta(requerimiento))) {
    for (const nombre of fs.readdirSync(carpeta(requerimiento))) {
      if (nombre !== `${idSeguro(id)}.json`) Object.keys(leer(path.join(carpeta(requerimiento), nombre))).forEach((ruta) => usados.add(ruta));
    }
  }
  return usados;
}

export function trabajoPendiente(requerimiento: string, id: string): string[] {
  const otros = usadosPorOtros(requerimiento, id);
  return Object.entries(leer(registro(requerimiento, id)))
    .filter(([ruta, cambio]) => {
      const completa = path.join(RAIZ, ruta);
      if (otros.has(ruta) || !fs.existsSync(completa)) return false;
      return cambio.antes === null || fs.readFileSync(completa).toString('base64') !== cambio.antes;
    })
    .map(([ruta]) => ruta);
}

export function trabajosPendientes(requerimiento: string, ids: string[]): Record<string, string[]> {
  return Object.fromEntries(ids.map((id) => [id, trabajoPendiente(requerimiento, id)] as const).filter(([, archivos]) => archivos.length));
}

function respaldar(destino: string, ruta: string): void {
  const copia = path.join(destino, ruta);
  fs.mkdirSync(path.dirname(copia), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, ruta), copia);
}

const IMPORTABLE = /\.[cm]?[jt]sx?$/i;
const IMPORTA = /(?:\bfrom|\bimport|\brequire\()\s*\(?\s*['"](\.[^'"]+)['"]/g;
const sinExtension = (ruta: string) => ruta.replace(IMPORTABLE, '');

function importados(ruta: string, texto: string): string[] {
  return [...texto.matchAll(IMPORTA)].map((hallado) => sinExtension(path.posix.join(path.posix.dirname(ruta), hallado[1])));
}

export function enUso(borrables: string[], restaurables: Map<string, string>, raiz: string = RAIZ): Set<string> {
  const usados = new Set<string>();
  const quedan = archivosDelProyecto(raiz).filter((ruta) => IMPORTABLE.test(ruta) && !borrables.includes(ruta) && !ruta.startsWith('target/'));
  for (let indice = 0; indice < quedan.length; indice++) {
    const ruta = quedan[indice];
    const referencias = importados(ruta, restaurables.get(ruta) ?? fs.readFileSync(path.join(raiz, ruta), 'utf-8'));
    for (const borrable of borrables) {
      if (usados.has(borrable) || !referencias.some((referencia) => referencia === sinExtension(borrable) || `${referencia}/index` === sinExtension(borrable))) continue;
      usados.add(borrable);
      quedan.push(borrable);
    }
  }
  return usados;
}

export function descartarTrabajo(requerimiento: string, id: string, sobrantes?: string[]): Descarte {
  const trabajo = leer(registro(requerimiento, id));
  const destino = path.join(RAIZ, 'target', 'runly', 'descartados', `${idSeguro(id)}-${Date.now()}`);
  const resultado: Descarte = { borrados: [], restaurados: [], conservados: [] };
  const elegidos = trabajoPendiente(requerimiento, id).filter((ruta) => !sobrantes || (trabajo[ruta].antes === null && sobrantes.includes(ruta)));
  const restaurables = new Map(elegidos
    .filter((ruta) => trabajo[ruta].antes !== null && trabajo[ruta].despues && huella(ruta) === trabajo[ruta].despues)
    .map((ruta) => [ruta, Buffer.from(trabajo[ruta].antes as string, 'base64').toString('utf-8')]));
  const usados = enUso(elegidos.filter((ruta) => trabajo[ruta].antes === null), restaurables);
  for (const ruta of elegidos) {
    const cambio = trabajo[ruta];
    const completa = path.join(RAIZ, ruta);
    if (usados.has(ruta)) {
      resultado.conservados.push(ruta);
    } else if (cambio.antes === null) {
      respaldar(destino, ruta);
      fs.rmSync(completa);
      if (fs.readdirSync(path.dirname(completa)).length === 0) fs.rmdirSync(path.dirname(completa));
      resultado.borrados.push(ruta);
    } else if (cambio.despues && huella(ruta) === cambio.despues) {
      respaldar(destino, ruta);
      fs.writeFileSync(completa, Buffer.from(cambio.antes, 'base64'));
      resultado.restaurados.push(ruta);
    } else {
      resultado.conservados.push(ruta);
    }
  }
  const lista = path.join(RAIZ, 'target', 'runly', 'creados.json');
  if (resultado.borrados.length && fs.existsSync(lista)) fs.writeFileSync(lista, JSON.stringify(creados().filter((ruta) => !resultado.borrados.includes(ruta))));
  if (!sobrantes) {
    olvidarTrabajo(requerimiento, id);
    olvidarBorrados(requerimiento, id);
  }
  return resultado;
}

export function instruccionDeContinuar(requerimiento: string, id: string): string[] {
  const archivos = trabajoPendiente(requerimiento, id);
  if (!archivos.length) return [];
  return [`Este caso quedó a medias en un intento anterior. Archivos de ese intento:\n${archivos.map((ruta) => `- ${ruta}`).join('\n')}\nContinúa en esos mismos archivos: léelos y complétalos o corrígelos. No crees otros paralelos ni con otro nombre. Si alguno sobra o lo reemplazas por uno nuevo, termina tu respuesta con una línea "SOBRA: ruta" por cada uno y Runly lo borrará.`];
}

export function sobrantesDelTexto(texto: string): string[] {
  return [...texto.matchAll(/^\s*SOBRA:\s*`?([^`\r\n]+?)`?\s*$/gm)].map((hallado) => hallado[1].trim().replaceAll('\\', '/'));
}
