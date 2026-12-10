import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { type Enrutador, leerJson, responderJson } from './rutas';

interface Billetera {
  monedas: number;
  saludos: Record<string, string>;
  casos: string[];
}

export interface Ganancia {
  proyecto: string;
  saludo?: boolean;
  casos?: string[];
  previas?: number;
}

const huella = (texto: string): string => createHash('sha1').update(texto).digest('hex').slice(0, 12);
const hoyLocal = (): string => new Date().toLocaleDateString('en-CA');

function leer(archivo: string): Billetera | null {
  try {
    const guardada = JSON.parse(fs.readFileSync(archivo, 'utf-8'));
    return { monedas: Number(guardada.monedas) || 0, saludos: guardada.saludos ?? {}, casos: guardada.casos ?? [] };
  } catch {
    return null;
  }
}

export function ganarMonedas(datos: Ganancia, hoy = hoyLocal(), archivo = process.env.RUNLY_MONEDAS ?? path.join(os.homedir(), '.runly', 'monedas.json')): { monedas: number; ganadas: number } {
  const billetera = leer(archivo) ?? { monedas: Math.min(1000, Math.max(0, Math.floor(Number(datos.previas) || 0))), saludos: {}, casos: [] };
  let ganadas = 0;
  const proyecto = huella(datos.proyecto);
  if (datos.saludo && billetera.saludos[proyecto] !== hoy) {
    billetera.saludos[proyecto] = hoy;
    ganadas++;
  }
  for (const caso of (datos.casos ?? []).slice(0, 500)) {
    const clave = huella(`${datos.proyecto}|${caso}`);
    if (billetera.casos.includes(clave)) continue;
    billetera.casos.push(clave);
    ganadas++;
  }
  billetera.monedas += ganadas;
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, JSON.stringify(billetera));
  return { monedas: billetera.monedas, ganadas };
}

export function registrarMonedas(enrutador: Enrutador): void {
  enrutador.ruta('POST', '/api/monedas', async ({ req }, res) => {
    const { saludo, casos, previas } = await leerJson<Partial<Ganancia>>(req);
    responderJson(res, 200, ganarMonedas({ proyecto: RAIZ, saludo: saludo === true, casos: Array.isArray(casos) ? casos.map(String) : [], previas }));
  });
}
