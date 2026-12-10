import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { Cuota } from './automatizacion';

const PESO_DEL_MODELO: Array<[RegExp, number]> = [[/haiku/i, 1], [/sonnet/i, 3], [/opus/i, 5], [/fable|mythos/i, 10]];

function peso(modelo: string, uso: Record<string, number | undefined>): number {
  const tokens = (uso.input_tokens ?? 0) + (uso.cache_creation_input_tokens ?? 0) * 1.25 + (uso.cache_read_input_tokens ?? 0) * 0.1 + (uso.output_tokens ?? 0) * 5;
  return tokens * (PESO_DEL_MODELO.find(([patron]) => patron.test(modelo))?.[1] ?? 3);
}

function transcripciones(carpeta: string, desde: number): string[] {
  let entradas: fs.Dirent[];
  try {
    entradas = fs.readdirSync(carpeta, { withFileTypes: true });
  } catch {
    return [];
  }
  return entradas.flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return transcripciones(ruta, desde);
    return entrada.name.endsWith('.jsonl') && fs.statSync(ruta).mtimeMs >= desde ? [ruta] : [];
  });
}

export function partePropia(desde: number, sesiones: Set<string>, carpeta = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects')): number | null {
  const mensajes = new Map<string, { propio: boolean; peso: number }>();
  for (const archivo of transcripciones(carpeta, desde)) {
    let texto: string;
    try {
      texto = fs.readFileSync(archivo, 'utf-8');
    } catch {
      continue;
    }
    for (const linea of texto.split('\n')) {
      if (!linea.includes('"usage"')) continue;
      try {
        const { timestamp, sessionId, message } = JSON.parse(linea);
        if (!message?.usage || !message.id || Date.parse(timestamp) < desde) continue;
        mensajes.set(message.id, { propio: sesiones.has(sessionId), peso: peso(String(message.model ?? ''), message.usage) });
      } catch {
        continue;
      }
    }
  }
  let propio = 0;
  let total = 0;
  for (const mensaje of mensajes.values()) {
    total += mensaje.peso;
    if (mensaje.propio) propio += mensaje.peso;
  }
  return propio ? propio / total : null;
}

export function parteDeLaCuenta(inicial: Cuota, ahora: Cuota, fraccion: number): Record<string, number> {
  return Object.fromEntries(Object.entries(ahora).flatMap(([ventana, { usado, reinicia }]) => {
    const antes = inicial[ventana as keyof Cuota];
    if (!antes || Math.abs((antes.reinicia ?? 0) - (reinicia ?? 0)) >= 120) return [];
    return [[ventana, Math.max(0, (usado - antes.usado) * 100 * fraccion)]];
  }).map(([ventana, parte]) => [ventana, Math.round((parte as number) * 10) / 10]));
}
