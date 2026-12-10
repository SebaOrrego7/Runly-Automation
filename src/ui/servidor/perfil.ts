import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ErrorDeUsuario } from './rutas';

export interface Perfil {
  tipo: 'plantilla' | 'existente' | 'subcarpeta';
  lenguaje: 'TypeScript' | 'JavaScript';
  gherkin: boolean;
  pom: boolean;
  carpetaPruebas: string;
  carpetaPaginas: string;
  ejemplo: string;
  comando: string;
  url: string;
}

export interface Deteccion {
  situacion: 'nuevo' | 'playwright' | 'sin-playwright' | 'personal';
  perfil: Perfil;
  ejemplos: string[];
}

export const ARCHIVO_PERFIL = 'runly.json';
export const SUBCARPETA = 'automatizacion';

const IGNORADAS = new Set(['node_modules', '.git', 'target', 'dist', 'build', 'planillas', '.features-gen', 'test-results', 'playwright-report', 'coverage']);
export const SIN_PESO = /^(\..*|readme.*|license.*|planillas|target)$/i;
const COMANDO_VALIDO = /^(npx|npm|pnpm|yarn)( [\w@:./=-]+)*$/;

export function archivosDelProyecto(raiz: string, relativa = '', nivel = 0): string[] {
  if (nivel > 6) return [];
  let entradas: fs.Dirent[];
  try {
    entradas = fs.readdirSync(path.join(raiz, relativa), { withFileTypes: true });
  } catch {
    return [];
  }
  return entradas.sort((a, b) => a.name.localeCompare(b.name)).flatMap((entrada) => {
    const ruta = relativa ? `${relativa}/${entrada.name}` : entrada.name;
    if (entrada.isDirectory()) return IGNORADAS.has(entrada.name) ? [] : archivosDelProyecto(raiz, ruta, nivel + 1);
    return entrada.isFile() ? [ruta] : [];
  });
}

function leerTexto(ruta: string): string {
  try {
    return fs.readFileSync(ruta, 'utf-8');
  } catch {
    return '';
  }
}

function leerPaquete(raiz: string): { scripts: Record<string, string>; dependencias: Record<string, string> } {
  try {
    const paquete = JSON.parse(leerTexto(path.join(raiz, 'package.json')));
    return { scripts: paquete.scripts ?? {}, dependencias: { ...paquete.dependencies, ...paquete.devDependencies } };
  } catch {
    return { scripts: {}, dependencias: {} };
  }
}

function comandoDePruebas(scripts: Record<string, string>): string {
  const nombre = Object.keys(scripts).find((clave) => /^[\w:-]+$/.test(clave) && /^(npx )?(bddgen( test)? && (npx )?)?playwright test$/.test(scripts[clave].trim()));
  if (!nombre) return 'npx playwright test';
  return nombre === 'test' ? 'npm test' : `npm run ${nombre}`;
}

const PERSONALES = ['desktop', 'documents', 'downloads', 'escritorio', 'documentos', 'descargas'];

export function esCarpetaPersonal(raiz: string, casa: string = os.homedir()): boolean {
  const limpia = (ruta: string) => path.resolve(ruta).toLowerCase();
  const nube = /^onedrive[^\\/]*$/;
  const relativa = path.relative(limpia(casa), limpia(raiz)).replaceAll('\\', '/');
  const partes = relativa.split('/');
  if (partes.length > 1 && nube.test(partes[0])) partes.shift();
  return limpia(raiz) === limpia(path.parse(path.resolve(raiz)).root)
    || limpia(raiz) === limpia(path.dirname(casa))
    || relativa === ''
    || nube.test(relativa)
    || (partes.length === 1 && PERSONALES.includes(partes[0]));
}

export function detectarProyecto(raiz: string): Deteccion {
  if (esCarpetaPersonal(raiz)) {
    return { situacion: 'personal', perfil: { tipo: 'existente', lenguaje: 'TypeScript', gherkin: false, pom: false, carpetaPruebas: 'tests', carpetaPaginas: '', ejemplo: '', comando: 'npx playwright test', url: '' }, ejemplos: [] };
  }
  const archivos = archivosDelProyecto(raiz);
  const { scripts, dependencias } = leerPaquete(raiz);
  const configuracion = archivos.find((ruta) => /^playwright\.config\.[cm]?[jt]s$/.test(ruta));
  const texto = configuracion ? leerTexto(path.join(raiz, configuracion)) : '';
  const conPlaywright = Boolean(configuracion || dependencias['@playwright/test'] || dependencias.playwright);
  const entradas = fs.existsSync(raiz) ? fs.readdirSync(raiz) : [];
  const specs = archivos.filter((ruta) => /\.(spec|test|e2e)\.[cm]?[jt]sx?$/.test(ruta));
  const features = archivos.filter((ruta) => ruta.endsWith('.feature'));
  const gherkin = Boolean(dependencias['playwright-bdd'] || dependencias['@cucumber/cucumber']);
  const ejemplos = (gherkin ? [...features, ...specs] : specs).slice(0, 40);
  const pagina = archivos.find((ruta) => /(^|\/)(pages|pageobjects|page-objects|pom)\//i.test(ruta)) ?? archivos.find((ruta) => /Page\.[jt]s$|\.page\.[jt]s$/.test(ruta));
  const ejemplo = ejemplos[0] ?? '';
  const carpetaPaginas = pagina ? /^(.*?(?:pages|pageobjects|page-objects|pom))\//i.exec(pagina)?.[1] ?? path.posix.dirname(pagina) : '';
  const testDir = /testDir\s*:\s*['"`](?:\.\/)?([\w./-]+?)\/?['"`]/.exec(texto)?.[1];
  return {
    situacion: conPlaywright ? 'playwright' : entradas.every((nombre) => SIN_PESO.test(nombre)) ? 'nuevo' : 'sin-playwright',
    perfil: {
      tipo: 'existente',
      lenguaje: archivos.some((ruta) => ruta === 'tsconfig.json' || /(?<!\.d)\.ts$/.test(ruta)) ? 'TypeScript' : 'JavaScript',
      gherkin,
      pom: Boolean(pagina),
      carpetaPruebas: testDir ?? (ejemplo.includes('/') ? ejemplo.split('/')[0] : 'tests'),
      carpetaPaginas,
      ejemplo,
      comando: comandoDePruebas(scripts),
      url: /baseURL\s*:[^'"`\n]*['"`](https?:\/\/[^'"`\s]+)['"`]/.exec(texto)?.[1] ?? '',
    },
    ejemplos,
  };
}

function rutaLimpia(valor: unknown): string {
  const ruta = String(valor ?? '').trim().replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '');
  if (ruta && (path.isAbsolute(ruta) || /^[a-z]:/i.test(ruta) || ruta.split('/').includes('..') || /[\n\r"`]/.test(ruta))) {
    throw new ErrorDeUsuario(`La ruta "${ruta}" debe estar dentro del repositorio.`);
  }
  return ruta;
}

function validar(datos: unknown): Perfil {
  const entrada = (datos ?? {}) as Record<string, unknown>;
  const tipo = entrada.tipo === 'plantilla' || entrada.tipo === 'subcarpeta' ? entrada.tipo : 'existente';
  const comando = String(entrada.comando ?? '').trim() || 'npx playwright test';
  if (!COMANDO_VALIDO.test(comando)) throw new ErrorDeUsuario('El comando de pruebas debe empezar con npx, npm, pnpm o yarn, sin encadenar otros.');
  const url = String(entrada.url ?? '').trim();
  if (url && !/^https?:\/\/\S+$/.test(url)) throw new ErrorDeUsuario('La URL del sistema debe empezar con http:// o https://');
  return {
    tipo,
    lenguaje: entrada.lenguaje === 'JavaScript' ? 'JavaScript' : 'TypeScript',
    gherkin: entrada.gherkin === true,
    pom: entrada.pom === true,
    carpetaPruebas: rutaLimpia(entrada.carpetaPruebas) || 'tests',
    carpetaPaginas: rutaLimpia(entrada.carpetaPaginas),
    ejemplo: rutaLimpia(entrada.ejemplo),
    comando,
    url,
  };
}

export function leerPerfil(raiz: string): Perfil | null {
  const ruta = path.join(raiz, ARCHIVO_PERFIL);
  if (fs.existsSync(ruta)) {
    try {
      return validar(JSON.parse(fs.readFileSync(ruta, 'utf-8')));
    } catch {
      return null;
    }
  }
  return fs.existsSync(path.join(raiz, 'src', 'scripts', 'ejecutar.ts')) ? validar({ tipo: 'plantilla' }) : null;
}

export function guardarPerfil(raiz: string, datos: unknown): Perfil {
  const perfil = validar(datos);
  fs.writeFileSync(path.join(raiz, ARCHIVO_PERFIL), `${JSON.stringify(perfil, null, 2)}\n`);
  if (perfil.tipo !== 'existente') return perfil;
  for (const carpeta of ['planillas', 'target']) {
    const ignorar = path.join(raiz, carpeta, '.gitignore');
    fs.mkdirSync(path.dirname(ignorar), { recursive: true });
    if (!fs.existsSync(ignorar)) fs.writeFileSync(ignorar, '*\n');
  }
  return perfil;
}
