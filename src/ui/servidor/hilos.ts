import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';

export interface Mensaje {
  de: 'tú' | 'claude' | 'runly';
  texto: string;
  fecha: string;
  resultado?: 'pasó' | 'falló' | 'detenido';
}

export interface Hilo {
  sesion?: string;
  mensajes: Mensaje[];
}

const MAXIMO = 60;

function archivo(raiz: string, requerimiento: string, id: string): string {
  const limpio = (texto: string): string => texto.replace(/[^\w.-]+/g, '-');
  return path.join(raiz, 'target', 'runly', 'hilos', limpio(requerimiento), `${limpio(id)}.json`);
}

export function leerHilo(requerimiento: string, id: string, raiz: string = RAIZ): Hilo {
  try {
    const hilo = JSON.parse(fs.readFileSync(archivo(raiz, requerimiento, id), 'utf-8')) as Hilo;
    return { sesion: hilo.sesion, mensajes: Array.isArray(hilo.mensajes) ? hilo.mensajes : [] };
  } catch {
    return { mensajes: [] };
  }
}

export function anotarHilo(requerimiento: string, id: string, cambio: { mensaje?: Omit<Mensaje, 'fecha'>; sesion?: string | null }, raiz: string = RAIZ): void {
  const hilo = leerHilo(requerimiento, id, raiz);
  if (cambio.mensaje?.texto.trim()) hilo.mensajes.push({ ...cambio.mensaje, texto: cambio.mensaje.texto.trim().slice(0, 1500), fecha: new Date().toISOString() });
  if (cambio.sesion) hilo.sesion = cambio.sesion;
  hilo.mensajes = hilo.mensajes.slice(-MAXIMO);
  const destino = archivo(raiz, requerimiento, id);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, JSON.stringify(hilo, null, 2));
}

export function reiniciarHilo(requerimiento: string, id: string, raiz: string = RAIZ): void {
  fs.rmSync(archivo(raiz, requerimiento, id), { force: true });
}

export function ultimoParrafo(texto: string): string {
  const partes = texto.split(/\n\s*\n/).map((parte) => parte.trim()).filter(Boolean);
  return (partes[partes.length - 1] ?? '').replace(/[*`#]/g, '').slice(0, 500);
}
