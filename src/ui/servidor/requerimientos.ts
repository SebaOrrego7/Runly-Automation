import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { rutaDelPdf } from '../web/nombres.js';
import { RAIZ, resolverRutaSegura } from './archivos';
import { cargarCatalogo } from './catalogo';
import { CARPETA_FEATURES, escenariosEnDisco, leerEstado } from './escenarios';
import { estadosDeCasos, perfilExistente } from './existente';
import { guardarPerfil } from './perfil';
import { excelDelRequerimiento, casosDelExcel, fijarIds, lecturaDelPlan,
  ARCHIVO_COLUMNAS, carpetaDelRequerimiento, claveEscenario, type Columnas, estadoDelCaso, type EstadoCaso, guardarColumnas, guardarPista, leerCasos, leerPistas,
  nombreLegible, requerimientoDelNombre,
} from './planilla';
import { estructuraDelProyecto, nuevoEscenario } from './estructura';
import { compararCasos } from './cambios';
import { csvDeResultados } from './exportar';
import { type Enrutador, ErrorDeUsuario, leerCuerpo, leerJson, responderJson } from './rutas';

const CARPETA_PLANILLAS = path.join(RAIZ, 'planillas');
const EXTENSIONES_EXCEL = ['.xlsx', '.xlsm', '.csv'];

function nombresDeRequerimientos(): string[] {
  if (!fs.existsSync(CARPETA_PLANILLAS)) return [];
  return fs.readdirSync(CARPETA_PLANILLAS, { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith('.'))
    .map((entrada) => entrada.name)
    .sort();
}

export function modulosDelRequerimiento(requerimiento: string, propios: Array<{ rutaFeature: string }> = []): string[] {
  if (estructuraDelProyecto() === 'modulos') {
    return [...new Set(propios.map((escenario) => escenario.rutaFeature.split('/')[0]).filter((carpeta) => carpeta && !carpeta.endsWith('.feature')))].sort();
  }
  const carpeta = path.join(CARPETA_FEATURES, requerimiento);
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).filter((entrada) => entrada.isDirectory()).map((entrada) => entrada.name).sort();
}

function esDelPlan(escenario: { rutaFeature: string; tags: string[] }, requerimiento: string, otros: string[]): boolean {
  const etiquetas = escenario.tags.map((tag) => tag.toLowerCase());
  if (otros.some((otro) => escenario.rutaFeature.startsWith(`${otro}/`))) return false;
  return etiquetas.includes(`@${requerimiento}`.toLowerCase()) || !otros.some((otro) => etiquetas.includes(`@${otro}`.toLowerCase()));
}

export function casosConEstado(requerimiento: string) {
  const lectura = leerCasos(requerimiento);
  const titulo = lectura.archivo ? nombreLegible(lectura.archivo) : '';
  if (perfilExistente()) {
    const guardados = estadosDeCasos(requerimiento);
    const pistas = leerPistas(requerimiento);
    const casos = lectura.casos.map((caso) => ({
      ...caso,
      pista: pistas[caso.id],
      estado: (guardados[caso.id]?.resultado ?? 'sin escenario') as EstadoCaso,
      escenarios: [],
      archivos: guardados[caso.id]?.archivos ?? [],
      reporte: guardados[caso.id]?.reporte,
      motivo: guardados[caso.id]?.motivo,
      fecha: guardados[caso.id]?.fecha,
      captura: guardados[caso.id]?.captura,
      pdfs: guardados[caso.id]?.pdfs ?? [],
    }));
    return { ...lectura, titulo, casos, modulos: [] };
  }
  const escenarios = escenariosEnDisco(cargarCatalogo());
  const estado = leerEstado();
  const pistas = leerPistas(requerimiento);
  const ajenos = nombresDeRequerimientos().filter((nombre) => nombre !== requerimiento);
  const delPlan = escenarios.filter((escenario) => esDelPlan(escenario, requerimiento, ajenos));
  const casos = lectura.casos.map((caso) => {
    const propios = delPlan.filter((escenario) => escenario.tags.some((tag) => tag.toLowerCase() === `@${caso.id}`.toLowerCase()));
    return {
      ...caso,
      pista: pistas[caso.id],
      estado: estadoDelCaso(caso, propios, estado),
      escenarios: propios.map((escenario) => ({
        ...escenario,
        ...estado[claveEscenario(escenario.rutaFeature, escenario.titulo)],
        pdf: fs.existsSync(path.join(RAIZ, rutaDelPdf(escenario))),
      })),
    };
  });
  return { ...lectura, titulo, casos, modulos: modulosDelRequerimiento(requerimiento, delPlan.filter((escenario) => escenario.tags.some((tag) => tag.toLowerCase() === `@${requerimiento}`.toLowerCase()))) };
}

function resumen(requerimiento: string) {
  try {
    const { archivo, casos } = casosConEstado(requerimiento);
    const estados: Partial<Record<EstadoCaso, number>> = {};
    for (const caso of casos) estados[caso.estado] = (estados[caso.estado] ?? 0) + 1;
    return { nombre: requerimiento, titulo: archivo ? nombreLegible(archivo) : '', archivo, total: casos.length, estados };
  } catch (error) {
    return { nombre: requerimiento, titulo: '', archivo: null, total: 0, estados: {}, error: (error as Error).message };
  }
}

function nombreDelArchivo(encabezado: string | string[] | undefined): string {
  const crudo = Array.isArray(encabezado) ? encabezado[0] : encabezado ?? '';
  let nombre: string;
  try {
    nombre = path.basename(decodeURIComponent(crudo));
  } catch {
    nombre = path.basename(crudo);
  }
  if (!nombre || !EXTENSIONES_EXCEL.includes(path.extname(nombre).toLowerCase())) {
    throw new ErrorDeUsuario('Solo se aceptan archivos Excel (.xlsx o .xlsm) o CSV.');
  }
  return nombre;
}

function lecturaSiExiste(requerimiento: string) {
  try {
    return leerCasos(requerimiento);
  } catch {
    return null;
  }
}

function exigirLegible(archivo: string, cuerpo: Buffer): void {
  if (!cuerpo.length) throw new ErrorDeUsuario('El archivo está vacío.');
  const prueba = fs.mkdtempSync(path.join(os.tmpdir(), 'runly-subida-'));
  try {
    fs.writeFileSync(path.join(prueba, archivo), cuerpo);
    casosDelExcel(path.join(prueba, archivo));
  } catch {
    throw new ErrorDeUsuario('No pude leer el archivo. Ábrelo en Excel, guárdalo de nuevo como .xlsx o .csv y vuelve a subirlo.');
  } finally {
    fs.rmSync(prueba, { recursive: true, force: true });
  }
}

export function urlDelSistema(raiz: string = RAIZ): string {
  const perfil = perfilExistente();
  const propiedades = path.join(raiz, 'src', 'resources', 'config.properties');
  const url = perfil ? perfil.url : fs.existsSync(propiedades) ? /^app\.url=(.*)$/m.exec(fs.readFileSync(propiedades, 'utf-8'))?.[1].trim() : '';
  return !url || /^https?:\/\/(www\.)?example\.(com|org)\b/i.test(url) ? '' : url;
}

function columnasLimpias(columnas: Columnas): Columnas {
  const limpias: Columnas = {};
  for (const campo of ['id', 'nombre', 'pasos', 'esperado', 'datos'] as const) {
    const valor = columnas[campo];
    if (valor === '' || (valor && /^[A-Z]{1,3}$/.test(valor))) limpias[campo] = valor;
  }
  if (/^\d{1,5}$/.test(columnas.filaInicio ?? '')) limpias.filaInicio = columnas.filaInicio;
  return limpias;
}

export function registrarRequerimientos(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/requerimientos', (_pedido, res) => {
    responderJson(res, 200, { requerimientos: nombresDeRequerimientos().map(resumen) });
  });

  enrutador.ruta('POST', '/api/requerimientos/subir', async ({ req }, res) => {
    const archivo = nombreDelArchivo(req.headers['x-nombre-archivo']);
    const indicado = String(req.headers['x-requerimiento'] ?? '').trim().toUpperCase();
    const requerimiento = indicado || requerimientoDelNombre(archivo);
    const cuerpo = await leerCuerpo(req);
    exigirLegible(archivo, cuerpo);
    const carpetaLocal = carpetaDelRequerimiento(requerimiento);
    const carpeta = carpetaLocal;
    fs.mkdirSync(carpeta, { recursive: true });
    const anterior = lecturaSiExiste(requerimiento);
    if (anterior?.casos.length) fijarIds(requerimiento);
    fs.writeFileSync(path.join(carpeta, archivo), cuerpo);
    if (JSON.stringify(casosDelExcel(path.join(carpeta, archivo)).encabezados) !== JSON.stringify(anterior?.encabezados)) {
      fs.rmSync(path.join(carpeta, ARCHIVO_COLUMNAS), { force: true });
    }
    if (anterior?.casos.length) fijarIds(requerimiento);
    const { hoja, columnas, encabezados, casos, urls } = leerCasos(requerimiento);
    const cambios = anterior?.casos.length && casos.length ? compararCasos(anterior.casos, casos) : null;
    responderJson(res, 200, { requerimiento, archivo, hoja, columnas, encabezados, urls, total: casos.length, cambios });
  });

  enrutador.ruta('GET', '/api/requerimientos/:req/casos', ({ parametros }, res) => {
    responderJson(res, 200, casosConEstado(parametros.req));
  });

  enrutador.ruta('GET', '/api/requerimientos/:req/resultados.csv', ({ parametros }, res) => {
    carpetaDelRequerimiento(parametros.req);
    const { casos } = casosConEstado(parametros.req);
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="resultados-${parametros.req}.csv"`, 'Cache-Control': 'no-store' });
    res.end(csvDeResultados(casos));
  });

  enrutador.ruta('GET', '/api/url-del-sistema', (_pedido, res) => {
    responderJson(res, 200, { url: urlDelSistema() });
  });

  enrutador.ruta('PUT', '/api/url-del-sistema', async ({ req }, res) => {
    const { url } = await leerJson<{ url?: string }>(req);
    if (!url || !/^https?:\/\/\S+$/.test(url)) throw new ErrorDeUsuario('La URL del sistema debe empezar con http:// o https://');
    const perfil = perfilExistente();
    if (perfil) {
      guardarPerfil(RAIZ, { ...perfil, url });
      return responderJson(res, 200, { url });
    }
    const propiedades = path.join(RAIZ, 'src', 'resources', 'config.properties');
    const texto = fs.existsSync(propiedades) ? fs.readFileSync(propiedades, 'utf-8') : '';
    fs.writeFileSync(propiedades, /^app\.url=.*$/m.test(texto) ? texto.replace(/^app\.url=.*$/m, () => `app.url=${url}`) : `app.url=${url}\n${texto}`);
    responderJson(res, 200, { url });
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/escenarios', async ({ parametros, req }, res) => {
    const { modulo } = await leerJson<{ modulo?: string }>(req);
    const creados: string[] = [];
    for (const caso of casosConEstado(parametros.req).casos.filter((item) => item.estado === 'sin escenario')) {
      const { ruta, texto } = nuevoEscenario(caso, parametros.req, modulo?.trim() || 'general');
      const destino = resolverRutaSegura(ruta);
      if (fs.existsSync(destino)) continue;
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, texto, 'utf-8');
      creados.push(caso.id);
    }
    responderJson(res, 200, { creados });
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/previa', async ({ parametros, req }, res) => {
    const excel = excelDelRequerimiento(parametros.req);
    if (!excel) throw new ErrorDeUsuario('No hay un Excel ni un CSV en este plan.', 404);
    const { casos, columnas } = lecturaDelPlan(parametros.req, excel, columnasLimpias(await leerJson<Columnas>(req)));
    responderJson(res, 200, { total: casos.length, casos: casos.slice(0, 50), columnas });
  });

  enrutador.ruta('PUT', '/api/requerimientos/:req/columnas', async ({ parametros, req }, res) => {
    const limpias = columnasLimpias(await leerJson<Columnas>(req));
    guardarColumnas(parametros.req, limpias);
    fijarIds(parametros.req);
    responderJson(res, 200, { columnas: limpias });
  });

  enrutador.ruta('PUT', '/api/requerimientos/:req/pista', async ({ parametros, req }, res) => {
    const { id, texto } = await leerJson<{ id?: string; texto?: string }>(req);
    if (!id) throw new ErrorDeUsuario('Falta el caso.');
    if (!leerCasos(parametros.req).casos.some((caso) => caso.id === id)) throw new ErrorDeUsuario('Ese caso no está en el plan.', 404);
    guardarPista(parametros.req, id, texto ?? '');
    responderJson(res, 200, { ok: true });
  });

  enrutador.ruta('GET', '/api/requerimientos/:req/avance', ({ parametros }, res) => {
    carpetaDelRequerimiento(parametros.req);
    const ruta = path.join(RAIZ, 'avance', `${parametros.req}.md`);
    responderJson(res, 200, { texto: fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf-8') : '' });
  });
}
