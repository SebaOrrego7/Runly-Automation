import type { IncomingMessage, ServerResponse } from 'node:http';
import { RutaNoPermitida } from './archivos';

export interface Pedido {
  metodo: string;
  url: URL;
  parametros: Record<string, string>;
  req: IncomingMessage;
}

export type Manejador = (pedido: Pedido, res: ServerResponse) => Promise<void> | void;

interface RutaRegistrada {
  metodo: string;
  patron: RegExp;
  nombres: string[];
  manejador: Manejador;
}

export class ErrorDeUsuario extends Error {
  constructor(mensaje: string, readonly estado = 400, readonly datos: Record<string, unknown> = {}) {
    super(mensaje);
  }
}

export class Enrutador {
  private readonly rutas: RutaRegistrada[] = [];

  ruta(metodo: string, patron: string, manejador: Manejador): void {
    const nombres: string[] = [];
    const expresion = patron.replace(/:(\w+)/g, (_coincidencia, nombre: string) => {
      nombres.push(nombre);
      return '([^/]+)';
    });
    this.rutas.push({ metodo, patron: new RegExp(`^${expresion}$`), nombres, manejador });
  }

  async manejar(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    for (const ruta of this.rutas) {
      const coincidencia = ruta.metodo === req.method ? ruta.patron.exec(url.pathname) : null;
      if (!coincidencia) continue;
      try {
        const parametros = Object.fromEntries(ruta.nombres.map((nombre, indice) => [nombre, decodificar(coincidencia[indice + 1])]));
        await ruta.manejador({ metodo: req.method ?? 'GET', url, parametros, req }, res);
      } catch (error) {
        responderError(res, error);
      }
      return true;
    }
    return false;
  }
}

function decodificar(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    throw new ErrorDeUsuario('La dirección está mal escrita.');
  }
}

export function responderJson(res: ServerResponse, estado: number, datos: unknown): void {
  if (res.headersSent) return;
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(datos));
}

export function errorLegible(mensaje: string): string {
  if (/Executable doesn't exist/i.test(mensaje)) return 'Falta instalar el navegador. Ejecuta "npx playwright install chromium" e intenta de nuevo.';
  if (/launchPersistentContext|browserType\.launch/.test(mensaje)) return 'No pude abrir el navegador. Cierra la ventana de navegador que haya quedado abierta e intenta de nuevo.';
  if (/net::ERR_|ENOTFOUND|ECONNREFUSED|ECONNRESET/.test(mensaje)) return 'El sistema no responde: revisa la VPN o la dirección.';
  const linea = mensaje.replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0].trim();
  return linea.length > 200 ? `${linea.slice(0, 199)}…` : linea || 'Algo falló. Revisa la terminal de Runly.';
}

export function responderError(res: ServerResponse, error: unknown): void {
  if (error instanceof RutaNoPermitida) return responderJson(res, 400, { error: error.message });
  if (error instanceof ErrorDeUsuario) return responderJson(res, error.estado, { error: error.message, ...error.datos });
  console.error(error);
  responderJson(res, 500, { error: errorLegible(error instanceof Error ? error.message : String(error)) });
}

export async function leerCuerpo(req: IncomingMessage, limiteBytes = 50 * 1024 * 1024): Promise<Buffer> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    total += (parte as Buffer).length;
    if (total > limiteBytes) throw new ErrorDeUsuario('El archivo es demasiado grande.', 413);
    partes.push(parte as Buffer);
  }
  return Buffer.concat(partes);
}

export async function leerJson<T>(req: IncomingMessage): Promise<T> {
  const cuerpo = (await leerCuerpo(req, 5 * 1024 * 1024)).toString('utf-8');
  try {
    return JSON.parse(cuerpo || '{}') as T;
  } catch {
    throw new ErrorDeUsuario('El cuerpo no es JSON válido.');
  }
}
