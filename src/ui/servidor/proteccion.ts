import * as fs from 'node:fs';
import * as path from 'node:path';
import { archivosDelProyecto } from './perfil';

export type Copia = Map<string, Buffer>;

const MAXIMO = 2 * 1024 * 1024;

export function tomarCopia(raiz: string): Copia {
  const copia: Copia = new Map();
  for (const relativa of archivosDelProyecto(raiz)) {
    const ruta = path.join(raiz, relativa);
    if (fs.statSync(ruta).size <= MAXIMO) copia.set(relativa, fs.readFileSync(ruta));
  }
  return copia;
}

function lineas(contenido: Buffer): string[] {
  return contenido.toString('utf-8').split('\n').map((linea) => linea.trimEnd()).filter(Boolean);
}

function conservaTodo(antes: Buffer, despues: Buffer): boolean {
  const nuevas = lineas(despues);
  let posicion = 0;
  return lineas(antes).every((linea) => {
    const encontrada = nuevas.indexOf(linea, posicion);
    posicion = encontrada + 1;
    return encontrada >= 0;
  });
}

export function restaurarPerdidas(raiz: string, copia: Copia, tocados: string[]): string[] {
  const restaurados: string[] = [];
  for (const relativa of new Set(tocados)) {
    const antes = copia.get(relativa);
    if (!antes) continue;
    const ruta = path.join(raiz, relativa);
    if (fs.existsSync(ruta) && conservaTodo(antes, fs.readFileSync(ruta))) continue;
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, antes);
    restaurados.push(relativa);
  }
  return restaurados;
}
