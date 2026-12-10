import * as fs from 'node:fs';
import * as path from 'node:path';

const OMITIDAS = new Set(['node_modules', '.git', 'target', 'dist', 'test-results', 'playwright-report']);
const CON_SECRETOS = /\.local\.properties$|^\.env(\..+)?$/;
const LOCAL = ['src', 'resources', 'config.local.properties'];
const NUEVAS = ['target', 'runly', 'claves-nuevas.properties'];

function pares(texto: string): Array<[string, string]> {
  return [...texto.matchAll(/^[ \t]*([A-Za-z_][\w.-]*)[ \t]*=[ \t]*(.*?)[ \t]*\r?$/gm)].map(([, clave, valor]) => [clave, valor]);
}

function archivos(carpeta: string, nivel = 0): string[] {
  if (nivel > 4) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return OMITIDAS.has(entrada.name) ? [] : archivos(ruta, nivel + 1);
    return CON_SECRETOS.test(entrada.name) && !/example|sample|ejemplo/i.test(entrada.name) ? [ruta] : [];
  });
}

export function carpetaPrivada(raiz: string, ...partes: string[]): string {
  const carpeta = path.join(raiz, 'target', 'runly', ...partes);
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, '.gitignore'), '*\n');
  return carpeta;
}

export function escribirSecretos(raiz: string): { ruta: string; nombres: string[] } {
  const claves = new Map<string, string>();
  for (const archivo of archivos(raiz)) {
    for (const [clave, valor] of pares(fs.readFileSync(archivo, 'utf-8'))) {
      const limpio = valor.replace(/^(["'])(.*)\1$/, '$2');
      if (limpio.length >= 4 && !claves.has(clave)) claves.set(clave, limpio);
    }
  }
  const ruta = path.join(carpetaPrivada(raiz, 'secretos'), '.env');
  fs.writeFileSync(ruta, [...claves].map(([clave, valor]) => (valor.includes("'") ? `${clave}="${valor}"\n` : `${clave}='${valor}'\n`)).join(''), { mode: 0o600 });
  return { ruta, nombres: [...claves.keys()] };
}

export function instruccionDeAcceso(nombres: string[], textoDelPlan: string): string[] {
  return [
    ...(nombres.length ? [`Claves de acceso ya configuradas: ${nombres.join(', ')}. No abras sus archivos. Para escribir una en el sistema, pasa el NOMBRE de la clave como texto en browser_type o browser_fill_form y el navegador pone el valor; verás <secret>nombre</secret> donde aparezca. No las pidas.`] : []),
    ...(textoDelPlan ? [`Antes de preguntar por un usuario, una clave u otro dato, lee ${textoDelPlan}: es el Excel completo, con todas sus hojas y casos. Si está ahí, úsalo y no preguntes.`] : []),
  ];
}

export function agregarClavesNuevas(raiz: string): void {
  const nuevas = path.join(raiz, ...NUEVAS);
  if (!fs.existsSync(nuevas)) return;
  const destino = path.join(raiz, ...LOCAL);
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf-8') : '';
  const conocidas = new Set(pares(actual).filter(([, valor]) => valor).map(([clave]) => clave));
  const lineas = pares(fs.readFileSync(nuevas, 'utf-8')).filter(([clave]) => !conocidas.has(clave)).map(([clave, valor]) => `${clave}=${valor}\n`);
  if (lineas.length) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${lineas.join('')}`);
  }
  fs.rmSync(nuevas, { force: true });
}
