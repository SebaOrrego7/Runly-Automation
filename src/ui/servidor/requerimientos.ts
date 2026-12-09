import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ, resolverRutaSegura } from './archivos';
import { cargarCatalogo } from './catalogo';
import { CARPETA_FEATURES, escenariosEnDisco, leerEstado } from './escenarios';
import {
  ARCHIVO_COLUMNAS, carpetaDelRequerimiento, casosDelExcel, claveEscenario, type Columnas, estadoDelCaso, type EstadoCaso, guardarColumnas, leerCasos,
  nombreLegible, requerimientoDelNombre,
} from './planilla';
import { nuevoEscenarioDesdeCaso } from './gherkin';
import { type Enrutador, ErrorDeUsuario, leerCuerpo, leerJson, responderJson } from './rutas';

const CARPETA_PLANILLAS = path.join(RAIZ, 'planillas');
const EXTENSIONES_EXCEL = ['.xlsx', '.xlsm'];

function nombresDeRequerimientos(): string[] {
  if (!fs.existsSync(CARPETA_PLANILLAS)) return [];
  return fs.readdirSync(CARPETA_PLANILLAS, { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith('.'))
    .map((entrada) => entrada.name)
    .sort();
}

export function modulosDelRequerimiento(requerimiento: string): string[] {
  const carpeta = path.join(CARPETA_FEATURES, requerimiento);
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).filter((entrada) => entrada.isDirectory()).map((entrada) => entrada.name).sort();
}

export function casosConEstado(requerimiento: string) {
  const lectura = leerCasos(requerimiento);
  const escenarios = escenariosEnDisco(cargarCatalogo());
  const estado = leerEstado();
  const casos = lectura.casos.map((caso) => {
    const propios = escenarios.filter((escenario) => escenario.tags.some((tag) => tag.toLowerCase() === `@${caso.id}`.toLowerCase()));
    return {
      ...caso,
      estado: estadoDelCaso(caso, escenarios, estado),
      escenarios: propios.map((escenario) => ({
        ...escenario,
        ...estado[claveEscenario(escenario.rutaFeature, escenario.titulo)],
      })),
    };
  });
  const titulo = lectura.archivo ? nombreLegible(lectura.archivo) : '';
  return { ...lectura, titulo, casos, modulos: modulosDelRequerimiento(requerimiento) };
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
    throw new ErrorDeUsuario('Solo se aceptan archivos Excel (.xlsx o .xlsm).');
  }
  return nombre;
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
    if (!requerimiento) {
      throw new ErrorDeUsuario('No se encontró el requerimiento en el nombre del archivo.', 422, { pideRequerimiento: true });
    }
    const carpetaLocal = carpetaDelRequerimiento(requerimiento);
    const carpeta = carpetaLocal;
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, archivo), cuerpo);
    fs.rmSync(path.join(carpeta, ARCHIVO_COLUMNAS), { force: true });
    const { hoja, columnas, encabezados, casos, urls } = leerCasos(requerimiento);
    responderJson(res, 200, { requerimiento, archivo, hoja, columnas, encabezados, urls, total: casos.length });
  });

  enrutador.ruta('GET', '/api/requerimientos/:req/casos', ({ parametros }, res) => {
    responderJson(res, 200, casosConEstado(parametros.req));
  });

  enrutador.ruta('PUT', '/api/url-del-sistema', async ({ req }, res) => {
    const { url } = await leerJson<{ url?: string }>(req);
    if (!url || !/^https?:\/\/\S+$/.test(url)) throw new ErrorDeUsuario('La URL del sistema debe empezar con http:// o https://');
    const propiedades = path.join(RAIZ, 'src', 'resources', 'config.properties');
    const texto = fs.existsSync(propiedades) ? fs.readFileSync(propiedades, 'utf-8') : '';
    fs.writeFileSync(propiedades, /^app\.url=.*$/m.test(texto) ? texto.replace(/^app\.url=.*$/m, () => `app.url=${url}`) : `app.url=${url}\n${texto}`);
    responderJson(res, 200, { url });
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/escenarios', async ({ parametros, req }, res) => {
    const { modulo } = await leerJson<{ modulo?: string }>(req);
    const creados: string[] = [];
    for (const caso of casosConEstado(parametros.req).casos.filter((item) => item.estado === 'sin escenario')) {
      const { ruta, texto } = nuevoEscenarioDesdeCaso(caso, parametros.req, modulo?.trim() || 'general');
      const destino = resolverRutaSegura(ruta);
      if (fs.existsSync(destino)) continue;
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, texto, 'utf-8');
      creados.push(caso.id);
    }
    responderJson(res, 200, { creados });
  });

  enrutador.ruta('PUT', '/api/requerimientos/:req/columnas', async ({ parametros, req }, res) => {
    const columnas = await leerJson<Columnas>(req);
    const limpias: Columnas = {};
    for (const campo of ['id', 'nombre', 'pasos', 'esperado', 'datos'] as const) {
      const valor = columnas[campo];
      if (valor && /^[A-Z]{1,3}$/.test(valor)) limpias[campo] = valor;
    }
    guardarColumnas(parametros.req, limpias);
    responderJson(res, 200, { columnas: limpias });
  });

  enrutador.ruta('GET', '/api/requerimientos/:req/avance', ({ parametros }, res) => {
    carpetaDelRequerimiento(parametros.req);
    const ruta = path.join(RAIZ, 'avance', `${parametros.req}.md`);
    responderJson(res, 200, { texto: fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf-8') : '' });
  });
}
