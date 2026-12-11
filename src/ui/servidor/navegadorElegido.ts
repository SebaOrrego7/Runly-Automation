import * as fs from 'node:fs';
import * as path from 'node:path';
import { navegadorInstalado, nombreDelCanal } from '../../../plantilla/src/utilidades/navegador';
import { RAIZ } from './archivos';
import { perfilExistente } from './existente';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

const CANALES = ['chrome', 'msedge'] as const;

export function elegirNavegador(raiz: string, canal: string): void {
  if (!CANALES.some((valido) => valido === canal)) throw new ErrorDeUsuario('Elige Chrome o Edge.');
  const ruta = path.join(raiz, 'src', 'resources', 'config.local.properties');
  const actual = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf-8') : '';
  const linea = `navegador.canal=${canal}`;
  const patron = /^[ \t]*navegador\.canal[ \t]*=[^\r\n]*/m;
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, patron.test(actual) ? actual.replace(patron, linea) : `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${linea}\n`);
}

function estado(): { disponible: boolean; elegido: string; instalados: string[] } {
  return { disponible: !perfilExistente(), elegido: nombreDelCanal(), instalados: CANALES.filter((canal) => navegadorInstalado(canal)) };
}

export function registrarNavegadorElegido(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/navegador', (_pedido, res) => {
    responderJson(res, 200, estado());
  });
  enrutador.ruta('PUT', '/api/navegador', async ({ req }, res) => {
    const { canal } = await leerJson<{ canal?: string }>(req);
    if (perfilExistente()) throw new ErrorDeUsuario('En este proyecto el navegador lo define su configuración de Playwright.', 409);
    elegirNavegador(RAIZ, String(canal ?? ''));
    responderJson(res, 200, estado());
  });
}
