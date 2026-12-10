import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { automatizacionEnCurso } from './automatizacion';
import { avisos, detener, ejecutar, EjecucionEnCurso, ejecucionEnCurso } from './ejecucion';
import { anotarArchivos, anotarResultado, carpetaDelReporte, creados, estadosDeCasos, idSeguro, lineaDePrueba, perfilExistente, registrarCreados, sinPruebas, type ResultadoDeCaso } from './existente';
import { informeDelPlan, motivoCorto, resumenDeCucumber } from './resultados';
import { cerrarSelector, elegirElemento } from './selector';
import { archivosDelProyecto, type Perfil } from './perfil';
import { casosConEstado } from './requerimientos';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

export interface Accion { clase: string; metodo: string; argumentos: string[] }
export interface Paso { palabra: string; texto: string; acciones: Accion[] }
export interface Borrador { requerimiento: string; id: string; nombre: string; pasos: Paso[] }
export interface Parametro { nombre: string; tipo: string; opcional: boolean }
export interface Metodo { nombre: string; parametros: Parametro[]; devuelve: string; ayuda: string }
export interface Pagina { clase: string; archivo: string; base: boolean; acceso: string; metodos: Metodo[] }
export interface Catalogo {
  pasos: Array<{ texto: string; archivo: string }>;
  paginas: Pagina[];
  claves: string[];
  mundo: { clase: string; archivo: string } | null;
  validar: string;
  config: string;
}

const CODIGO = /(?<!\.d)\.[cm]?[jt]s$/;
const NO_ES_METODO = new Set(['constructor', 'if', 'for', 'while', 'switch', 'catch', 'function', 'return']);
const BUSCADORES: Record<string, (valor: string) => string> = {
  boton: (valor) => `getByRole('button', { name: ${literal(valor)} })`,
  enlace: (valor) => `getByRole('link', { name: ${literal(valor)} })`,
  campo: (valor) => `getByLabel(${literal(valor)})`,
  casilla: (valor) => `getByRole('checkbox', { name: ${literal(valor)} })`,
  lista: (valor) => `getByRole('combobox', { name: ${literal(valor)} })`,
  texto: (valor) => `getByText(${literal(valor)})`,
  css: (valor) => `locator(${literal(valor)})`,
};

function literal(valor: string): string {
  return `'${valor.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replace(/\r?\n/g, ' ')}'`;
}

function leer(raiz: string, ruta: string): string {
  try {
    return fs.readFileSync(path.join(raiz, ruta), 'utf-8').replace(/\r\n/g, '\n');
  } catch {
    return '';
  }
}

function partirParametros(texto: string): Parametro[] {
  return texto.split(/,(?![^<({[]*[>)}\]])/).map((parte) => parte.trim()).filter(Boolean).map((parte) => {
    const [declaracion, valor] = parte.split(/=(?!>)/);
    const [nombre, ...tipo] = declaracion.split(':');
    return {
      nombre: nombre.replace(/\b(private|public|protected|readonly)\b/g, '').replace('?', '').trim(),
      tipo: tipo.join(':').trim(),
      opcional: valor !== undefined || nombre.includes('?'),
    };
  });
}

function metodosDe(lineas: string[]): Metodo[] {
  const metodos: Metodo[] = [];
  let nivel = 1;
  let ayuda: string[] = [];
  for (let indice = 0; indice < lineas.length && nivel > 0; indice++) {
    const linea = lineas[indice].trim();
    if (nivel === 1 && linea.startsWith('//')) {
      ayuda.push(linea.replace(/^\/+\s*/, ''));
      continue;
    }
    if (nivel === 1 && /^(public\s+)?(async\s+)?\w+\(/.test(linea)) {
      let firma = linea;
      for (let siguiente = indice + 1; !firma.includes('{') && siguiente < lineas.length && siguiente < indice + 8; siguiente++) firma += ` ${lineas[siguiente].trim()}`;
      const partes = /^(?:public\s+)?(?:async\s+)?(\w+)\((.*?)\)\s*(?::\s*([^{]+?))?\s*\{/.exec(firma);
      if (partes && !NO_ES_METODO.has(partes[1])) {
        metodos.push({ nombre: partes[1], parametros: partirParametros(partes[2]), devuelve: partes[3] ?? '', ayuda: ayuda.join(' ') });
      }
    }
    const limpia = linea.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '').replace(/\/\/.*$/, '');
    nivel += (limpia.match(/\{/g)?.length ?? 0) - (limpia.match(/\}/g)?.length ?? 0);
    ayuda = [];
  }
  return metodos;
}

export function catalogoDelProyecto(raiz: string, perfil: Perfil, excluir = ''): Catalogo {
  const archivos = archivosDelProyecto(raiz);
  const codigo = archivos.filter((ruta) => CODIGO.test(ruta)).map((ruta) => ({ ruta, texto: leer(raiz, ruta) }));
  const pasos = codigo.filter(({ ruta }) => ruta !== excluir).flatMap(({ ruta, texto }) => [...texto.matchAll(/\b(?:Given|When|Then|Dado|Cuando|Entonces)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)]
    .map((partes) => ({ texto: partes[2].replace(/\\(['"`\\])/g, '$1'), archivo: ruta })));
  const accesos = new Map<string, string>();
  let mundo: Catalogo['mundo'] = null;
  for (const { ruta, texto } of codigo) {
    for (const partes of texto.matchAll(/(\w+)\(\)\s*(?::\s*\w+)?\s*\{\s*return new (\w+)\(/g)) {
      accesos.set(partes[2], partes[1]);
      const clase = /export class (\w+)/.exec(texto)?.[1];
      if (clase) mundo = { clase, archivo: ruta };
    }
  }
  const paginas = codigo.filter(({ ruta }) => perfil.carpetaPaginas && ruta.startsWith(`${perfil.carpetaPaginas}/`)).flatMap(({ ruta, texto }) => {
    const lineas = texto.split('\n');
    return lineas.flatMap((linea, indice) => {
      const clase = /^export\s+(?:default\s+)?(abstract\s+)?class\s+(\w+)/.exec(linea);
      if (!clase) return [];
      return [{ clase: clase[2], archivo: ruta, base: Boolean(clase[1]) || /^Base/.test(clase[2]), acceso: accesos.get(clase[2]) ?? '', metodos: metodosDe(lineas.slice(indice + 1)) }];
    });
  }).sort((a, b) => Number(a.base) - Number(b.base) || a.clase.localeCompare(b.clase));
  const claves = archivos.filter((ruta) => ruta.endsWith('.properties')).flatMap((ruta) => [...leer(raiz, ruta).matchAll(/^\s*([A-Za-z][\w.-]*)\s*=/gm)].map((partes) => partes[1]));
  return {
    pasos,
    paginas,
    claves: [...new Set(claves)].sort(),
    mundo,
    validar: codigo.find(({ texto }) => /export\s+(?:async\s+)?function validar\(\s*\w+\s*:\s*PdfReportManager/.test(texto))?.ruta ?? '',
    config: codigo.find(({ ruta, texto }) => /config\.[cm]?[jt]s$/.test(ruta) && /export\s+function get\(/.test(texto))?.ruta ?? '',
  };
}

function coincide(expresion: string, texto: string): boolean {
  const patron = expresion.replace(/[.*+?^$|[\]\\]/g, '\\$&')
    .replace(/\{string\}/g, `("[^"]*"|'[^']*')`)
    .replace(/\{int\}/g, '-?\\d+')
    .replace(/\{float\}/g, '-?\\d*\\\\?\\.?\\d+')
    .replace(/\{word\}/g, '\\S+')
    .replace(/\{\w*\}/g, '.+')
    .replace(/\(([^()'"|]+)\)/g, '(?:$1)?');
  try {
    return new RegExp(`^${patron}$`).test(texto);
  } catch {
    return expresion === texto;
  }
}

function una(texto: unknown): string {
  return String(texto ?? '').replace(/\s+/g, ' ').trim();
}

function carpetaRaiz(rutas: string[], patron: RegExp, porDefecto: string): string {
  for (const ruta of rutas) {
    const partes = patron.exec(ruta);
    if (partes) return partes[1];
  }
  return porDefecto;
}

function destinos(raiz: string, perfil: Perfil, borrador: Borrador): { feature: string; pasos: string; spec: string; plan: string; id: string } {
  const archivos = archivosDelProyecto(raiz).filter((ruta) => !ruta.includes('/runly/'));
  const plan = idSeguro(borrador.requerimiento);
  const id = idSeguro(borrador.id);
  const extension = perfil.lenguaje === 'JavaScript' ? 'js' : 'ts';
  const features = carpetaRaiz(archivos.filter((ruta) => ruta.endsWith('.feature')), /^((?:.*?\/)?features)\//i, `${perfil.carpetaPruebas}/features`);
  const pasos = carpetaRaiz(archivos.filter((ruta) => /\.steps\.[jt]s$/.test(ruta)), /^((?:.*?\/)?(?:steps|step-definitions|step_definitions))\//i, `${perfil.carpetaPruebas}/steps`);
  return {
    feature: `${features}/runly/${plan}/${id}.feature`,
    pasos: `${pasos}/runly/${plan}/${id}.steps.${extension}`,
    spec: `${perfil.carpetaPruebas}/runly/${plan}/${id}.spec.${extension}`,
    plan,
    id,
  };
}

function importar(desde: string, hacia: string): string {
  const relativa = path.posix.relative(path.posix.dirname(desde), hacia.replace(CODIGO, ''));
  return relativa.startsWith('.') ? relativa : `./${relativa}`;
}

function cuerpoDelPaso(catalogo: Catalogo, paso: Paso, datos: string[], destino: string, imports: Map<string, string>, enCucumber: boolean): string[] {
  const pagina = enCucumber ? 'this.page' : 'page';
  const receptor = (clase: Pagina): string => {
    const concreta = clase.base
      ? catalogo.paginas.find((otra) => !otra.base && paso.acciones.some((accion) => accion.clase === otra.clase)) ?? catalogo.paginas.find((otra) => !otra.base)
      : clase;
    if (!concreta) throw new ErrorDeUsuario(`Para usar ${clase.clase} hace falta una página concreta en el proyecto.`);
    if (enCucumber && concreta.acceso) return `this.${concreta.acceso}()`;
    imports.set(concreta.clase, `import { ${concreta.clase} } from '${importar(destino, concreta.archivo)}';`);
    return `new ${concreta.clase}(${pagina}${enCucumber ? ', this.pdfReport' : ''})`;
  };
  return paso.acciones.map((accion) => {
    const clase = catalogo.paginas.find((item) => item.clase === accion.clase);
    const metodo = clase?.metodos.find((item) => item.nombre === accion.metodo);
    if (!clase || !metodo) throw new ErrorDeUsuario(`No encontré ${accion.clase}.${accion.metodo} en el proyecto.`);
    const argumentos: Array<string | null> = metodo.parametros.map((parametro, indice) => {
      const valor = String(accion.argumentos[indice] ?? '').trim();
      if (!valor && (parametro.nombre === 'paso' || parametro.nombre === 'descripcion')) return literal(una(paso.texto));
      if (!valor) {
        if (parametro.opcional) return null;
        throw new ErrorDeUsuario(`Falta "${parametro.nombre}" en ${metodo.nombre} (paso "${una(paso.texto)}").`);
      }
      if (parametro.tipo.includes('Locator')) {
        const [tipo, ...resto] = valor.split(':');
        return Object.hasOwn(BUSCADORES, tipo) && resto.length ? `${pagina}.${BUSCADORES[tipo](resto.join(':'))}` : `${pagina}.locator(${literal(valor)})`;
      }
      if (valor.startsWith('config:') && catalogo.config) {
        imports.set('get', `import { get } from '${importar(destino, catalogo.config)}';`);
        return `get(${literal(valor.slice(7))})`;
      }
      const dato = datos.indexOf(valor);
      if (dato >= 0 && enCucumber) return `dato${dato + 1}`;
      return parametro.tipo === 'number' && Number.isFinite(Number(valor)) ? String(Number(valor)) : literal(valor);
    });
    while (argumentos.length && argumentos.at(-1) === null) argumentos.pop();
    const llamada = `await ${receptor(clase)}.${metodo.nombre}(${argumentos.map((argumento) => argumento ?? 'undefined').join(', ')})`;
    if (!/boolean/.test(metodo.devuelve)) return `  ${llamada};`;
    const frase = una(paso.texto);
    if (!enCucumber) return `  expect(${llamada}).toBe(true);`;
    if (catalogo.validar) {
      imports.set('validar', `import { validar } from '${importar(destino, catalogo.validar)}';`);
      return `  await validar(${receptor(clase)}.getPdfReport(), ${literal(frase)},\n    ${llamada},\n    ${literal(`Se cumple: ${frase}`)},\n    ${literal(`No se cumple: ${frase}`)});`;
    }
    imports.set('assert', "import * as assert from 'node:assert';");
    return `  assert.ok(${llamada}, ${literal(`No se cumple: ${frase}`)});`;
  });
}

function limpiar(borrador: Borrador): Paso[] {
  const pasos = (borrador.pasos ?? []).map((paso) => ({
    palabra: ['Given', 'When', 'Then', 'And'].includes(paso.palabra) ? paso.palabra : 'And',
    texto: una(paso.texto),
    acciones: paso.acciones ?? [],
  })).filter((paso) => paso.texto);
  if (!pasos.length) throw new ErrorDeUsuario('Agrega al menos un paso.');
  return pasos;
}

export function generarCaso(raiz: string, perfil: Perfil, borrador: Borrador): Array<{ ruta: string; texto: string }> {
  const rutas = destinos(raiz, perfil, borrador);
  const catalogo = catalogoDelProyecto(raiz, perfil, rutas.pasos);
  const pasos = limpiar(borrador);
  const nombre = una(borrador.nombre) || rutas.id;
  const imports = new Map<string, string>();
  if (!perfil.gherkin) {
    const bloques = pasos.map((paso) => `  await test.step(${literal(paso.texto)}, async () => {\n${cuerpoDelPaso(catalogo, paso, [], rutas.spec, imports, false).map((linea) => `  ${linea}`).join('\n') || '    test.fixme();'}\n  });`);
    return [{
      ruta: rutas.spec,
      texto: `import { test, expect } from '@playwright/test';\n${[...imports.values()].join('\n')}\n\ntest(${literal(`${rutas.id} ${nombre} @${rutas.id}`)}, async ({ page }) => {\n${bloques.join('\n')}\n});\n`,
    }];
  }
  const espanol = /^#\s*language:\s*es/m.test(leer(raiz, perfil.ejemplo));
  const palabras: Record<string, string> = espanol ? { Given: 'Dado', When: 'Cuando', Then: 'Entonces', And: 'Y' } : { Given: 'Given', When: 'When', Then: 'Then', And: 'And' };
  const feature = `${espanol ? '# language: es\nCaracterística' : 'Feature'}: ${rutas.plan} ${rutas.id}\n\n  @${rutas.id} @${rutas.plan}\n  ${espanol ? 'Escenario' : 'Scenario'}: ${nombre}\n${pasos.map((paso) => `    ${palabras[paso.palabra]} ${paso.texto}`).join('\n')}\n`;
  const definiciones: string[] = [];
  const definidos = new Set<string>();
  const usadas = new Set<string>();
  let palabra = 'Given';
  for (const paso of pasos) {
    if (paso.palabra !== 'And') palabra = paso.palabra;
    if (catalogo.pasos.some((existente) => coincide(existente.texto, paso.texto))) continue;
    const datos = [...paso.texto.matchAll(/"([^"]*)"/g)].map((partes) => partes[1]);
    const expresion = paso.texto.split(/"[^"]*"/).map((trozo) => trozo.replace(/[(){}/\\]/g, '\\$&')).join('{string}');
    if (definidos.has(expresion)) continue;
    definidos.add(expresion);
    usadas.add(palabra);
    const cuerpo = cuerpoDelPaso(catalogo, paso, datos, rutas.pasos, imports, true);
    const firma = [`this: ${catalogo.mundo?.clase ?? 'any'}`, ...datos.map((_dato, indice) => `dato${indice + 1}: string`)].join(', ');
    definiciones.push(`${palabra}(${literal(expresion)}, async function (${firma}) {\n${cuerpo.length ? cuerpo.join('\n') : "  return 'pending';"}\n});`);
  }
  const archivos = [{ ruta: rutas.feature, texto: feature }];
  if (!definiciones.length) return archivos;
  if (catalogo.mundo) imports.set('mundo', `import type { ${catalogo.mundo.clase} } from '${importar(rutas.pasos, catalogo.mundo.archivo)}';`);
  const cabecera = [`import { ${['Given', 'Then', 'When'].filter((item) => usadas.has(item)).join(', ')} } from '@cucumber/cucumber';`, ...imports.values()].join('\n');
  return [...archivos, { ruta: rutas.pasos, texto: `${cabecera}\n\n${definiciones.join('\n\n')}\n` }];
}

export function guardarCaso(raiz: string, perfil: Perfil, borrador: Borrador): string[] {
  const archivos = generarCaso(raiz, perfil, borrador);
  const propios = new Set(creados(raiz));
  const ajeno = archivos.find(({ ruta }) => fs.existsSync(path.join(raiz, ruta)) && !propios.has(ruta));
  if (ajeno) throw new ErrorDeUsuario(`${ajeno.ruta} ya existe y no lo creó Runly. Usa Copiar y pégalo donde quieras.`, 409);
  for (const { ruta, texto } of archivos) {
    fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
    fs.writeFileSync(path.join(raiz, ruta), texto);
  }
  const rutas = archivos.map(({ ruta }) => ruta);
  registrarCreados(rutas, raiz);
  return rutas;
}

function archivoBorrador(raiz: string, requerimiento: string, id: string): string {
  return path.join(raiz, 'target', 'runly', 'borradores', idSeguro(requerimiento), `${idSeguro(id)}.json`);
}

function borradorInicial(requerimiento: string, caso: { id: string; nombre: string; pasos: string; esperado: string }): Borrador {
  const lineas = caso.pasos.split(/\r?\n/).map((linea) => una(linea.replace(/^\s*(?:\d+\s*[.)-]|[-*•])\s*/, ''))).filter(Boolean);
  const pasos = lineas.map((texto, indice) => ({ palabra: indice === 0 ? 'Given' : indice === 1 ? 'When' : 'And', texto, acciones: [] }));
  const esperado = una(caso.esperado);
  if (esperado) pasos.push({ palabra: 'Then', texto: esperado, acciones: [] });
  return { requerimiento, id: caso.id, nombre: caso.nombre, pasos };
}

function perfilObligatorio(): Perfil {
  const perfil = perfilExistente();
  if (!perfil) throw new ErrorDeUsuario('El ayudante es para proyectos que ya existen.');
  return perfil;
}

function comandoDelCaso(perfil: Perfil, borrador: Borrador): string {
  return lineaDePrueba(perfil, borrador.id, RAIZ, borrador.requerimiento).replace(/ --(?:format|reporter)[ =].*$/, '');
}

function urlDelSistema(perfil: Perfil): string {
  if (perfil.url) return perfil.url;
  for (const ruta of archivosDelProyecto(RAIZ).filter((archivo) => /config[\w.]*\.properties$/.test(archivo))) {
    const url = /^app\.url\s*=\s*(https?:\S+)/m.exec(leer(RAIZ, ruta))?.[1];
    if (url) return url;
  }
  return '';
}

function pdfsDesde(inicio: number): string[] {
  const carpeta = path.join(RAIZ, 'target');
  if (!fs.existsSync(carpeta)) return [];
  return (fs.readdirSync(carpeta, { recursive: true }) as string[])
    .filter((ruta) => ruta.endsWith('.pdf') && fs.statSync(path.join(carpeta, ruta)).mtimeMs >= inicio)
    .map((ruta) => `target/${ruta.replaceAll('\\', '/')}`);
}

export function archivosParaCorrer(guardado: ResultadoDeCaso | undefined): string[] {
  if (!guardado?.archivos.length) throw new ErrorDeUsuario('Este caso todavía no tiene prueba: ármala a mano o pídela a Claude.');
  return guardado.archivos;
}

function exigirLibre(): void {
  if (automatizacionEnCurso() || ejecucionEnCurso()) throw new ErrorDeUsuario(new EjecucionEnCurso().message, 409);
}

const LARGO_EJEMPLO = 4000;

function ejemplosLeidos(raiz: string, rutas: string[]): string {
  const bloques = [...new Set(rutas.filter(Boolean))].flatMap((ruta) => {
    const completo = path.join(raiz, ruta);
    if (!fs.existsSync(completo) || !fs.statSync(completo).isFile()) return [];
    const texto = fs.readFileSync(completo, 'utf-8').replace(/\r\n/g, '\n').trim();
    return texto && texto.length <= LARGO_EJEMPLO ? [`### ${ruta}\n\`\`\`\n${texto}\n\`\`\``] : [];
  });
  return bloques.length ? `Archivos para imitar, ya leídos: no los vuelvas a abrir salvo que vayas a editarlos.\n${bloques.join('\n')}` : '';
}

export function mapaDelProyecto(raiz: string, perfil: Perfil): string {
  const { paginas, pasos, claves, mundo } = catalogoDelProyecto(raiz, perfil, '');
  const ejemplos = ejemplosLeidos(raiz, [perfil.ejemplo, pasos[0]?.archivo ?? '', paginas.find((pagina) => !pagina.base)?.archivo ?? '', mundo?.archivo ?? '']);
  const lineas = [
    ...paginas.map((pagina) => `- ${pagina.clase}: ${pagina.metodos.map((metodo) => `${metodo.nombre}(${metodo.parametros.map((parametro) => parametro.nombre).join(', ')})`).join(', ')}`),
    pasos.length ? `- Pasos que ya existen: ${pasos.map((paso) => paso.texto).join(' | ')}` : '',
    claves.length ? `- Claves de configuración (solo los nombres): ${claves.join(', ')}` : '',
  ].filter(Boolean);
  const bases = paginas.filter((pagina) => pagina.base);
  if (bases.length) lineas.push(`- No abras ${bases.map((pagina) => pagina.archivo).join(' ni ')}: sus métodos ya están completos aquí arriba (element es un Locator; paso y descripcion son textos). Ábrelo solo si una prueba falla dentro de uno de esos métodos.`);
  const mapa = lineas.length ? `Mapa del proyecto, ya revisado por Runly. No explores el repositorio ni abras archivos de configuración: abre solo los archivos que vayas a imitar o ampliar.\n${lineas.join('\n')}` : '';
  return [mapa, ejemplos].filter(Boolean).join('\n\n');
}

async function ejecutarCaso(perfil: Perfil, borrador: Borrador) {
  exigirLibre();
  return correrCaso(perfil, borrador.requerimiento, borrador.id, guardarCaso(RAIZ, perfil, borrador));
}

async function correrCaso(perfil: Perfil, requerimiento: string, caso: string, archivos: string[]) {
  exigirLibre();
  const id = idSeguro(caso);
  const carpeta = carpetaDelReporte(id);
  fs.rmSync(path.join(RAIZ, carpeta), { recursive: true, force: true });
  const json = perfil.gherkin ? ` --format json:${carpeta}/resultado.json` : '';
  const inicio = Date.now() - 1000;
  let salida = '';
  const escuchar = (evento: { tipo?: string; texto?: string }): void => {
    if (evento.tipo === 'consola' && evento.texto) salida = (salida + evento.texto).slice(-8000);
  };
  const codigo = await new Promise<number | null>((resolver) => {
    avisos.on('evento', escuchar);
    avisos.once('fin', (fin: number | null) => resolver(fin));
    ejecutar([], [`${lineaDePrueba(perfil, id, RAIZ, requerimiento)}${json}`], { PLAYWRIGHT_HTML_OUTPUT_DIR: carpeta, PLAYWRIGHT_HTML_OPEN: 'never' }, true);
  });
  avisos.off('evento', escuchar);
  const vacia = sinPruebas(salida);
  const paso = codigo === 0 && !vacia;
  const resumen = resumenDeCucumber(leer(RAIZ, `${carpeta}/resultado.json`));
  const ultimas = salida.split('\n').map((linea) => linea.trim()).filter(Boolean);
  const motivo = paso ? '' : vacia ? 'No se encontró ningún escenario con los tags de este caso.' : resumen.motivo || motivoCorto(salida);
  let captura: string | undefined;
  if (!paso && resumen.imagen) {
    captura = `${carpeta}/falla.png`;
    fs.writeFileSync(path.join(RAIZ, captura), resumen.imagen);
  }
  const pdfs = pdfsDesde(inicio);
  anotarResultado(requerimiento, caso, paso ? 'pasó' : 'falló', archivos, { motivo, captura, pdfs });
  const reporte = fs.existsSync(path.join(RAIZ, carpeta, 'index.html')) ? `${carpeta}/index.html` : undefined;
  return { paso, motivo, captura, reporte, pdfs, consola: salida.slice(-3000) };
}

function guardarInforme(requerimiento: string): string {
  const { casos, titulo } = casosConEstado(requerimiento);
  const guardados = estadosDeCasos(requerimiento);
  const html = informeDelPlan(titulo || requerimiento, casos.map((caso) => {
    const captura = guardados[caso.id]?.captura;
    return {
      id: caso.id,
      nombre: caso.nombre,
      estado: caso.estado,
      motivo: guardados[caso.id]?.motivo,
      fecha: guardados[caso.id]?.fecha,
      captura: captura && fs.existsSync(path.join(RAIZ, captura)) ? fs.readFileSync(path.join(RAIZ, captura)) : null,
    };
  }));
  const ruta = `target/runly/informes/${idSeguro(requerimiento)}.html`;
  fs.mkdirSync(path.dirname(path.join(RAIZ, ruta)), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, ruta), html);
  return ruta;
}

export function registrarAyudante(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/ayudante/:req/:id', ({ parametros }, res) => {
    const perfil = perfilObligatorio();
    const { casos } = casosConEstado(parametros.req);
    const caso = casos.find((item) => item.id === parametros.id);
    if (!caso) throw new ErrorDeUsuario('No encontré ese caso en el plan.', 404);
    let borrador = borradorInicial(parametros.req, caso);
    try {
      borrador = JSON.parse(fs.readFileSync(archivoBorrador(RAIZ, parametros.req, parametros.id), 'utf-8'));
    } catch {
      borrador.requerimiento = parametros.req;
    }
    const catalogo = catalogoDelProyecto(RAIZ, perfil, destinos(RAIZ, perfil, borrador).pasos);
    responderJson(res, 200, { caso, borrador, catalogo, gherkin: perfil.gherkin, siguientes: casos.map((item) => item.id) });
  });

  enrutador.ruta('POST', '/api/ayudante/vista', async ({ req }, res) => {
    const perfil = perfilObligatorio();
    const borrador = await leerJson<Borrador>(req);
    const catalogo = catalogoDelProyecto(RAIZ, perfil, destinos(RAIZ, perfil, borrador).pasos);
    const existentes = borrador.pasos.map((paso) => perfil.gherkin && catalogo.pasos.some((item) => coincide(item.texto, una(paso.texto))));
    fs.mkdirSync(path.dirname(archivoBorrador(RAIZ, borrador.requerimiento, borrador.id)), { recursive: true });
    fs.writeFileSync(archivoBorrador(RAIZ, borrador.requerimiento, borrador.id), JSON.stringify(borrador, null, 2));
    try {
      responderJson(res, 200, { existentes, archivos: generarCaso(RAIZ, perfil, borrador), comando: comandoDelCaso(perfil, borrador) });
    } catch (error) {
      if (!(error instanceof ErrorDeUsuario)) throw error;
      responderJson(res, 200, { existentes, archivos: [], aviso: error.message });
    }
  });

  enrutador.ruta('POST', '/api/ayudante/ejecutar', async ({ req }, res) => {
    const perfil = perfilObligatorio();
    responderJson(res, 200, await ejecutarCaso(perfil, await leerJson<Borrador>(req)));
  });

  enrutador.ruta('POST', '/api/ayudante/correr', async ({ req }, res) => {
    const perfil = perfilObligatorio();
    const { requerimiento, id } = await leerJson<{ requerimiento: string; id: string }>(req);
    responderJson(res, 200, await correrCaso(perfil, requerimiento, id, archivosParaCorrer(estadosDeCasos(requerimiento)[id])));
  });

  enrutador.ruta('POST', '/api/ayudante/detener', (_pedido, res) => {
    detener();
    responderJson(res, 200, {});
  });

  enrutador.ruta('POST', '/api/ayudante/elegir', async (_pedido, res) => {
    const url = urlDelSistema(perfilObligatorio());
    try {
      responderJson(res, 200, { valor: await elegirElemento(url) });
    } catch (error) {
      if (error instanceof ErrorDeUsuario) throw error;
      throw new ErrorDeUsuario(`No pude abrir el navegador: ${String((error as Error).message).split('\n')[0]}`);
    }
  });

  enrutador.ruta('POST', '/api/ayudante/cerrar-selector', async (_pedido, res) => {
    await cerrarSelector();
    responderJson(res, 200, {});
  });

  enrutador.ruta('POST', '/api/informe/:req', ({ parametros }, res) => {
    perfilObligatorio();
    responderJson(res, 200, { ruta: guardarInforme(parametros.req) });
  });

  enrutador.ruta('POST', '/api/ayudante/guardar', async ({ req }, res) => {
    const perfil = perfilObligatorio();
    const borrador = await leerJson<Borrador>(req);
    const rutas = guardarCaso(RAIZ, perfil, borrador);
    anotarArchivos(borrador.requerimiento, borrador.id, rutas);
    responderJson(res, 200, { rutas, comando: comandoDelCaso(perfil, borrador) });
  });
}
