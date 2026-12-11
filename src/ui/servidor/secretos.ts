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

function guardadas(raiz: string): Map<string, string> {
  const claves = new Map<string, string>();
  for (const archivo of archivos(raiz)) {
    for (const [clave, valor] of pares(fs.readFileSync(archivo, 'utf-8'))) {
      const limpio = valor.replace(/^(["'])(.*)\1$/, '$2');
      if (limpio.length >= 4 && !claves.has(clave)) claves.set(clave, limpio);
    }
  }
  return claves;
}

export function esPrivado(ruta: string): boolean {
  return ruta.startsWith('target/') || CON_SECRETOS.test(path.basename(ruta));
}

export function clavesEnElCodigo(raiz: string, escritos: Array<{ ruta: string; texto: string; antes: string }>, caso: { nombre: string; esperado: string; datos: string }): string[] {
  const rechazo = /incorrect|err[oó]ne|inv[aá]lid|rechaz|equivocad/i.test(`${caso.nombre} ${caso.esperado}`);
  const delExcel = rechazo ? [] : [...caso.datos.matchAll(/(?:clave|contraseña|password)[^:=\n]{0,20}[:=]\s*(\S+)/gi)].map(([, valor]) => valor.replace(/[.,;]$/, ''));
  const configuradas = [...guardadas(raiz)].filter(([nombre]) => /clave|pass|contrase|secret|token/i.test(nombre)).map(([, valor]) => valor);
  const secretas = [...new Set([...delExcel, ...configuradas])].filter((valor) => valor.length >= 6);
  return escritos.filter(({ ruta, texto, antes }) => {
    if (esPrivado(ruta)) return false;
    const previas = new Set(antes.split(/\r?\n/));
    const nuevas = texto.split(/\r?\n/).filter((linea) => !previas.has(linea)).join('\n');
    return secretas.some((valor) => nuevas.includes(valor));
  }).map(({ ruta }) => `${ruta}: tiene la clave escrita en el código. Sácala y léela desde la configuración o una variable de entorno.`);
}

export function escribirSecretos(raiz: string): { ruta: string; nombres: string[] } {
  const claves = guardadas(raiz);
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

function ignorarEnGit(raiz: string, nombre: string): void {
  const ruta = path.join(raiz, '.gitignore');
  const texto = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf-8') : '';
  if (!texto.split(/\r?\n/).includes(nombre)) fs.writeFileSync(ruta, `${texto}${texto && !texto.endsWith('\n') ? '\n' : ''}${nombre}\n`);
}

export function ocultarDeGit(raiz: string): void {
  for (const nombre of ['ui', 'runly']) {
    const carpeta = path.join(raiz, 'target', nombre);
    fs.mkdirSync(carpeta, { recursive: true });
    if (!fs.existsSync(path.join(carpeta, '.gitignore'))) fs.writeFileSync(path.join(carpeta, '.gitignore'), '*\n');
  }
}

export const ES_SECRETO = /clave|contrase|password|passwd|secret|token/i;

function entreComillas(valor: string): string {
  const comilla = ["'", '"', '`'].find((otra) => !valor.includes(otra)) ?? "'";
  return `${comilla}${valor}${comilla}`;
}

function entornoGuardado(raiz: string): Map<string, string> {
  const ruta = path.join(raiz, '.env.local');
  return new Map(fs.existsSync(ruta) ? pares(fs.readFileSync(ruta, 'utf-8')).map(([clave, valor]) => [clave, valor.replace(/^(["'`])(.*)\1$/, '$2')]) : []);
}

export function variableDeEntorno(raiz: string, pendientes: Map<string, string>): (valor: string) => string {
  const guardadas = entornoGuardado(raiz);
  return (valor) => {
    for (let numero = 1; ; numero++) {
      const nombre = numero === 1 ? 'QA_CLAVE' : `QA_CLAVE_${numero}`;
      const actual = guardadas.get(nombre) ?? pendientes.get(nombre);
      if (actual === undefined) pendientes.set(nombre, valor);
      if (actual === undefined || actual === valor) return nombre;
    }
  };
}

export function guardarEnEntorno(raiz: string, nuevas: Map<string, string>): void {
  if (nuevas.size === 0) return;
  ignorarEnGit(raiz, '.env.local');
  const destino = path.join(raiz, '.env.local');
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf-8') : '';
  const lineas = [...nuevas].map(([nombre, valor]) => `${nombre}=${entreComillas(valor)}\n`).join('');
  fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${lineas}`);
}

export function agregarClavesNuevas(raiz: string, existente = false): void {
  const nuevas = path.join(raiz, ...NUEVAS);
  if (!fs.existsSync(nuevas)) return;
  const destino = path.join(raiz, ...(existente ? ['.env.local'] : LOCAL));
  if (existente) ignorarEnGit(raiz, '.env.local');
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf-8') : '';
  const conocidas = new Set(pares(actual).filter(([, valor]) => valor).map(([clave]) => clave));
  const lineas = pares(fs.readFileSync(nuevas, 'utf-8')).filter(([clave]) => !conocidas.has(clave)).map(([clave, valor]) => `${clave}=${valor}\n`);
  if (lineas.length) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${lineas.join('')}`);
  }
  fs.rmSync(nuevas, { force: true });
}
