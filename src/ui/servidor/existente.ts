import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { leerPerfil, type Perfil } from './perfil';

export interface ResultadoDeCaso {
  resultado?: 'pasó' | 'falló';
  fecha: string;
  archivos: string[];
  reporte?: string;
  motivo?: string;
  captura?: string;
  pdfs?: string[];
}

export function sinPruebas(salida: string): boolean {
  return /(^|\n)\s*0 scenarios\b|No tests found/.test(salida);
}

const ARCHIVO_ESTADO = path.join(RAIZ, 'target', 'runly', 'estado.json');

export function perfilExistente(): Perfil | null {
  const perfil = leerPerfil(RAIZ);
  return perfil?.tipo === 'existente' ? perfil : null;
}

export function idSeguro(id: string): string {
  return id.replace(/[^\w.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '') || 'caso';
}

export function carpetaDelReporte(id: string): string {
  return `target/runly/reportes/${idSeguro(id)}`;
}

function comandoCucumber(perfil: Perfil, raiz: string): string {
  try {
    const paquete = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf-8'));
    const dependencias = { ...paquete.dependencies, ...paquete.devDependencies };
    if (!dependencias['@cucumber/cucumber'] || dependencias['playwright-bdd']) return '';
    if (!/playwright/.test(perfil.comando)) return perfil.comando;
    return paquete.scripts?.test ? 'npm test' : 'npx cucumber-js';
  } catch {
    return '';
  }
}

export function lineaDePrueba(perfil: Perfil, id: string, raiz: string = RAIZ, requerimiento = ''): string {
  const plan = requerimiento ? idSeguro(requerimiento) : '';
  const limpio = idSeguro(id);
  const cucumber = perfil.gherkin ? comandoCucumber(perfil, raiz) : '';
  if (cucumber) return `${cucumber}${cucumber.startsWith('npx ') ? '' : ' --'} --tags "@${limpio}${plan ? ` and @${plan}` : ''}" --format html:${carpetaDelReporte(id)}/index.html`;
  const separador = perfil.comando.startsWith('npx ') ? '' : ' --';
  const generar = perfil.gherkin ? 'npx bddgen && ' : '';
  const exacto = `\\b${limpio.replaceAll('.', '\\.')}\\b`;
  const filtro = plan ? `(?=.*${exacto})(?=.*@${plan.replaceAll('.', '\\.')}\\b)` : exacto;
  return `${generar}${perfil.comando}${separador} --grep "${filtro}" --reporter=list,html --output=target/runly/resultados/${limpio} --trace=on`;
}

export function estadosDeCasos(requerimiento: string): Record<string, ResultadoDeCaso> {
  try {
    return JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf-8'))[requerimiento] ?? {};
  } catch {
    return {};
  }
}

export function anotarResultado(requerimiento: string, id: string, resultado: 'pasó' | 'falló', archivos: string[], detalle: { motivo?: string; captura?: string; pdfs?: string[] } = {}): void {
  let todos: Record<string, Record<string, ResultadoDeCaso>> = {};
  try {
    todos = JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf-8'));
  } catch {
    todos = {};
  }
  const previos = todos[requerimiento]?.[id]?.archivos ?? [];
  const reporte = `${carpetaDelReporte(id)}/index.html`;
  todos[requerimiento] = {
    ...todos[requerimiento],
    [id]: {
      resultado,
      fecha: new Date().toISOString(),
      archivos: [...new Set([...previos, ...archivos])].filter((ruta) => fs.existsSync(path.join(RAIZ, ruta))),
      reporte: fs.existsSync(path.join(RAIZ, reporte)) ? reporte : undefined,
      ...detalle,
    },
  };
  fs.mkdirSync(path.dirname(ARCHIVO_ESTADO), { recursive: true });
  fs.writeFileSync(ARCHIVO_ESTADO, JSON.stringify(todos, null, 2));
}

export function olvidarBorrados(requerimiento: string, id: string): void {
  let todos: Record<string, Record<string, ResultadoDeCaso>>;
  try {
    todos = JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf-8'));
  } catch {
    return;
  }
  const caso = todos[requerimiento]?.[id];
  if (!caso || caso.resultado === 'pasó') return;
  const quedan = caso.archivos.filter((ruta) => fs.existsSync(path.join(RAIZ, ruta)));
  if (quedan.length === caso.archivos.length) return;
  if (quedan.length) caso.archivos = quedan;
  else delete todos[requerimiento][id];
  fs.writeFileSync(ARCHIVO_ESTADO, JSON.stringify(todos, null, 2));
}

export function creados(raiz: string = RAIZ): string[] {
  try {
    return JSON.parse(fs.readFileSync(path.join(raiz, 'target', 'runly', 'creados.json'), 'utf-8'));
  } catch {
    return [];
  }
}

export function registrarCreados(rutas: string[], raiz: string = RAIZ): void {
  const archivo = path.join(raiz, 'target', 'runly', 'creados.json');
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, JSON.stringify([...new Set([...creados(raiz), ...rutas])]));
}

export function anotarArchivos(requerimiento: string, id: string, archivos: string[]): void {
  let todos: Record<string, Record<string, ResultadoDeCaso>> = {};
  try {
    todos = JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf-8'));
  } catch {
    todos = {};
  }
  todos[requerimiento] = { ...todos[requerimiento], [id]: { fecha: new Date().toISOString(), archivos } };
  fs.mkdirSync(path.dirname(ARCHIVO_ESTADO), { recursive: true });
  fs.writeFileSync(ARCHIVO_ESTADO, JSON.stringify(todos, null, 2));
}

export function separarPropios(tocados: string[], existian: (ruta: string) => boolean): string[] {
  registrarCreados(tocados.filter((ruta) => !existian(ruta)));
  const propios = new Set(creados());
  return tocados.filter((ruta) => !propios.has(ruta));
}

export function capturaDelFallo(id: string): string | undefined {
  const carpeta = path.join(RAIZ, 'target', 'runly', 'resultados', idSeguro(id));
  if (!fs.existsSync(carpeta)) return undefined;
  const imagen = (fs.readdirSync(carpeta, { recursive: true }) as string[]).find((ruta) => ruta.endsWith('.png'));
  return imagen ? path.join(carpeta, imagen) : undefined;
}

export function instruccionExistente(perfil: Perfil, datos: { id: string; nombre: string; pasos: string; esperado: string; datos?: string }, requerimiento: string): string[] {
  const guias = fs.readdirSync(RAIZ).filter((nombre) => /\.md$/i.test(nombre));
  return [
    `Automatiza el caso ${datos.id} del requerimiento ${requerimiento} en este repositorio, que ya existe. Escribe exactamente como escribe el proyecto.`,
    [
      'Cómo es el proyecto, según su dueño:',
      `- Playwright con ${perfil.lenguaje}.`,
      `- ${perfil.gherkin ? 'Usa Gherkin (.feature con sus steps).' : 'No usa Gherkin: son pruebas de Playwright.'}`,
      `- ${perfil.pom ? `Usa Page Object Model${perfil.carpetaPaginas ? ` en ${perfil.carpetaPaginas}` : ''}.` : 'No usa Page Object Model.'}`,
      `- Las pruebas están en ${perfil.carpetaPruebas}.`,
      perfil.ejemplo ? `- Caso de ejemplo para copiar el estilo: ${perfil.ejemplo}. Léelo primero.` : '',
    ].filter(Boolean).join('\n'),
    guias.length ? `Lee antes ${guias.join(', ')} y respeta lo que digan.` : '',
    'Antes de escribir, mira cómo está ordenado y nombrado el proyecto (carpetas por módulo o por caso, dónde van los steps compartidos, mayúsculas y guiones de los nombres de archivo, orden de los tags, prefijos de los localizadores, nombres de métodos y de clases, si usa World o fixtures) y haz lo mismo: pon cada archivo donde lo pondría el equipo, con sus mismos nombres. Su orden manda sobre cualquier otra convención.',
    `Caso del Excel. Nombre: ${datos.nombre}`,
    `Pasos:\n${datos.pasos || '(sin pasos)'}`,
    `Resultado esperado:\n${datos.esperado || '(sin resultado)'}`,
    datos.datos ? `Datos de entrada (úsalos, no los preguntes):\n${datos.datos}` : '',
    perfil.gherkin ? `El escenario debe llevar los tags @${idSeguro(datos.id)} y @${idSeguro(requerimiento)}.` : `El título de la prueba debe incluir ${idSeguro(datos.id)} y @${idSeguro(requerimiento)}.`,
    datos.esperado ? '' : 'No hay resultado esperado: comprueba al final lo que el nombre del caso promete y dilo en tu línea final. Si no está claro qué debe verse, pregunta.',
    'No borres ni cambies líneas que ya existen: crea archivos nuevos o agrega líneas. Runly revierte lo demás. No cambies la configuración ni package.json, y no instales dependencias.',
    'Usuario y clave se leen como ya lo hace el proyecto. Si el Excel trae el usuario y la clave, úsalos para recorrer el caso. Si no están ni en el Excel ni en el proyecto, pregunta. Nunca escribas en el código los datos reales de acceso, aunque otras pruebas del proyecto los tengan escritos: en ese caso anótalos como QA_USUARIO=valor y QA_CLAVE=valor en target/runly/claves-nuevas.properties (Runly los guarda en .env.local, fuera de git) y léelos en la prueba con process.loadEnvFile(\'.env.local\') y process.env.QA_CLAVE.',
    `Antes de escribir, recorre el caso en el sistema con la herramienta recorrer, mandando en cada llamada todos los pasos que puedas seguidos, y usa los localizadores que devuelve. Si al recorrer creas, cambias o borras datos, déjalos como estaban antes de terminar, y haz que la prueba pueda ejecutarse más de una vez.${perfil.url ? ` El sistema está en ${perfil.url}.` : ''}`,
    'No puedes ejecutar comandos: Runly genera y ejecuta las pruebas y te devuelve lo que falle. Termina con una línea corta de lo que hiciste.',
  ].filter(Boolean);
}
