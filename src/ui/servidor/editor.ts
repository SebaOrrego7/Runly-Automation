import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { estaDentro } from './archivos';
import { ErrorDeUsuario } from './rutas';
import { esPrivado } from './secretos';

const huellaDe = (texto: string): string => createHash('sha1').update(texto).digest('hex');

function ubicar(raiz: string, ruta: string, tocadas: string[]): string {
  const completa = path.resolve(raiz, ruta);
  if (!tocadas.includes(ruta) || esPrivado(ruta) || !estaDentro(path.resolve(raiz), completa)) throw new ErrorDeUsuario('Ese archivo no se puede editar desde aquí.', 403);
  if (!fs.existsSync(completa)) throw new ErrorDeUsuario('Ese archivo ya no existe.', 404);
  return completa;
}

export function leerParaEditar(raiz: string, ruta: string, tocadas: string[]): { ruta: string; texto: string; huella: string } {
  const texto = fs.readFileSync(ubicar(raiz, ruta, tocadas), 'utf-8').replace(/\r\n/g, '\n');
  return { ruta, texto, huella: huellaDe(texto) };
}

type Compilador = { transformSync(texto: string, opciones: { loader: string }): unknown };

function errorDeSintaxis(raiz: string, ruta: string, texto: string): string | null {
  const loader = /\.([cm]?[tj]sx?)$/.exec(ruta)?.[1].replace(/^[cm]/, '');
  if (!loader) return null;
  let compilador: Compilador | undefined;
  for (const desde of [path.join(raiz, 'package.json'), __filename]) {
    try {
      compilador = createRequire(desde)('esbuild') as Compilador;
      break;
    } catch {}
  }
  try {
    compilador?.transformSync(texto, { loader });
    return null;
  } catch (error) {
    const primero = (error as { errors?: Array<{ text: string; location?: { line: number } }> }).errors?.[0];
    return primero?.location ? `Hay un error en la línea ${primero.location.line}: ${primero.text}` : null;
  }
}

export function guardarEdicion(raiz: string, ruta: string, tocadas: string[], texto: string, huella: string, forzar = false): { huella: string } {
  const completa = ubicar(raiz, ruta, tocadas);
  const previo = fs.readFileSync(completa, 'utf-8');
  if (huellaDe(previo.replace(/\r\n/g, '\n')) !== huella) throw new ErrorDeUsuario('El archivo cambió mientras lo editabas. Ciérralo y ábrelo de nuevo.', 409);
  const limpio = texto.replace(/\r\n/g, '\n');
  const fallo = forzar ? null : errorDeSintaxis(raiz, ruta, limpio);
  if (fallo) throw new ErrorDeUsuario(`${fallo}. Corrígelo, o guarda otra vez para dejarlo así.`, 422);
  fs.writeFileSync(completa, previo.includes('\r\n') ? limpio.replace(/\n/g, '\r\n') : limpio, 'utf-8');
  return { huella: huellaDe(limpio) };
}
