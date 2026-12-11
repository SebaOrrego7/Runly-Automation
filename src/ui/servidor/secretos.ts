import * as fs from 'node:fs';
import * as path from 'node:path';

const OMITIDAS = new Set(['node_modules', '.git', 'target', 'dist', 'test-results', 'playwright-report']);
const CON_SECRETOS = /\.local\.properties$|^\.env(\..+)?$/;
const LOCAL = ['src', 'resources', 'config.local.properties'];
const NUEVAS = ['target', 'runly', 'claves-nuevas.properties'];
const COMPARTIDAS = ['src', 'resources', 'config.properties'];
const DE_ACCESO = /usuario|user|clave|contrase|password|secret|token/i;
const NO_SON_ACCESO = new Set(['navegador.canal']);
const NOMBRA_CLAVE = /(?:clave|contraseña|password)\b[^:=\n]{0,20}?(?:[:=]|\bes\b)[ \t]*(\S+)/gi;
const DE_RECHAZO = /equivocad|incorrect|err[oó]ne|inv[aá]lid|\bmala\b/i;
const TERMINA_AHI = /^[ \t]*($|[\r\n\t;|])/;
const COLUMNA_CLAVE = /^(clave|contraseña|password)s?( de acceso| de ingreso| usuario)?$/i;
const NO_ES_CLAVE = /^(in)?(correct|v[aá]lid)[ao]s?$|^(err[oó]ne|equivocad|vac[ií])[ao]s?$|^(cualquiera|ninguna|usuario|clave|contraseña|password)$/i;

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
  const compartidas = path.join(raiz, ...COMPARTIDAS);
  for (const archivo of [...archivos(raiz), ...(fs.existsSync(compartidas) ? [compartidas] : [])]) {
    for (const [clave, valor] of pares(fs.readFileSync(archivo, 'utf-8'))) {
      const limpio = valor.replace(/^(["'])(.*)\1$/, '$2');
      if (archivo === compartidas && !DE_ACCESO.test(clave)) continue;
      if (limpio.length >= 4 && !NO_SON_ACCESO.has(clave) && !claves.has(clave)) claves.set(clave, limpio);
    }
  }
  return claves;
}

export function variablesDelProyecto(raiz: string): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const nombre of ['.env', '.env.local']) {
    const ruta = path.join(raiz, nombre);
    if (!fs.existsSync(ruta)) continue;
    for (const [clave, valor] of pares(fs.readFileSync(ruta, 'utf-8'))) {
      const limpio = valor.replace(/^(["'`])(.*)\1$/, '$2');
      variables[clave] = limpio;
      if (clave.includes('.')) variables[clave.toUpperCase().replace(/\./g, '_')] = limpio;
    }
  }
  return variables;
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
    ...(nombres.length ? [`Claves de acceso ya configuradas: ${nombres.join(', ')}. No abras sus archivos. Para escribir una en el sistema, pon el NOMBRE de la clave como valor en recorrer y el navegador pone el valor real; verás <secret>nombre</secret> donde aparezca. No las pidas.`] : []),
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

const limpiarValor = (valor: string): string => valor.replace(/[.,;|)]+$/, '').replace(/^(["'`])(.*)\1$/, '$2');
const pareceClave = (valor: string): boolean => valor.length >= 4 && valor.length <= 64 && !/\s/.test(valor) && !NO_ES_CLAVE.test(valor);
const conSignos = (valor: string): boolean => /[^\p{L}]/u.test(valor);

export function clavesEnTexto(texto: string): string[] {
  return [...new Set([...texto.matchAll(NOMBRA_CLAVE)].flatMap((hallada) => {
    const [todo, crudo] = hallada;
    const valor = limpiarValor(crudo);
    const sola = /[;|]$/.test(crudo) || TERMINA_AHI.test(texto.slice(hallada.index + todo.length));
    const aProposito = DE_RECHAZO.test(todo.slice(0, -crudo.length));
    return !aProposito && pareceClave(valor) && (conSignos(valor) || sola) ? [valor] : [];
  }))];
}

export function clavesDeFilas(filas: Array<{ celdas: Array<[string, string]> }>): string[] {
  const columnas = new Set<string>();
  const halladas = new Set<string>();
  for (const { celdas } of filas) {
    const titulos = celdas.filter(([, valor]) => COLUMNA_CLAVE.test(valor.trim()));
    for (const [columna, valor] of celdas) if (columnas.has(columna) && pareceClave(valor)) halladas.add(valor);
    for (const [columna] of titulos) {
      columnas.add(columna);
      const siguiente = celdas[celdas.findIndex(([otra]) => otra === columna) + 1]?.[1];
      if (siguiente && pareceClave(siguiente) && conSignos(siguiente)) halladas.add(siguiente);
    }
  }
  return [...halladas];
}

export function guardarClaves(raiz: string, valores: string[], existente = false): number {
  const sabidas = guardadas(raiz);
  const conocidos = new Set([...sabidas].filter(([nombre]) => ES_SECRETO.test(nombre)).map(([, valor]) => valor));
  const nuevas = new Map<string, string>();
  const nombreLibre = (): string => {
    for (let numero = 1; ; numero++) {
      const nombre = existente ? `QA_CLAVE${numero === 1 ? '' : `_${numero}`}` : `qa.clave${numero === 1 ? '' : numero}`;
      if (!sabidas.has(nombre) && !nuevas.has(nombre)) return nombre;
    }
  };
  for (const valor of new Set(valores)) if (!conocidos.has(valor)) nuevas.set(nombreLibre(), valor);
  if (nuevas.size === 0) return 0;
  if (existente) guardarEnEntorno(raiz, nuevas);
  else {
    ignorarEnGit(raiz, LOCAL.join('/'));
    const destino = path.join(raiz, ...LOCAL);
    const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf-8') : '';
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${[...nuevas].map(([nombre, valor]) => `${nombre}=${valor}\n`).join('')}`);
  }
  return nuevas.size;
}

export function ocultarClaves(raiz: string, texto: string): string {
  return [...guardadas(raiz)]
    .filter(([nombre]) => ES_SECRETO.test(nombre))
    .sort(([, uno], [, otro]) => otro.length - uno.length)
    .reduce((limpio, [nombre, valor]) => limpio.replace(new RegExp(`(?<![\\p{L}\\p{N}])${valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), () => nombre), texto);
}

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
  const sabidas = guardadas(raiz);
  const real = (valor: string): string => sabidas.get(valor.replace(/^<secret>(.*)<\/secret>$/, '$1')) ?? valor;
  const lineas = pares(fs.readFileSync(nuevas, 'utf-8')).filter(([clave]) => !conocidas.has(clave)).map(([clave, valor]) => `${clave}=${real(valor)}\n`);
  if (lineas.length) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${lineas.join('')}`);
  }
  fs.rmSync(nuevas, { force: true });
}
