import * as fs from 'node:fs';
import * as path from 'node:path';
import { type Fila, leerHojas } from '../../../plantilla/src/utilidades/xlsx';
import { resolverRutaSegura } from './archivos';
import { ErrorDeUsuario } from './rutas';

export interface Columnas {
  id?: string;
  nombre?: string;
  pasos?: string;
  esperado?: string;
  datos?: string;
}

export interface CasoExcel {
  id: string;
  nombre: string;
  pasos: string;
  esperado: string;
  datos?: string;
}

export interface EscenarioEnDisco {
  rutaFeature: string;
  titulo: string;
  tags: string[];
  pasosSinDefinir: number;
}

export interface ResultadoUi {
  resultado: string;
  fecha: string;
  error?: string;
}

export type EstadoUi = Record<string, ResultadoUi>;

export type EstadoCaso = 'sin escenario' | 'falta automatizar' | 'sin ejecutar' | 'pasó' | 'falló'
  | 'no automatizable' | 'defecto conocido';

export const ARCHIVO_COLUMNAS = 'columnas.json';
export const ARCHIVO_CASOS = 'casos.json';
const EXTENSIONES_EXCEL = ['.xlsx', '.xlsm'];

export function requerimientoDelNombre(nombreArchivo: string): string | null {
  return /R\d+/i.exec(path.basename(nombreArchivo))?.[0].toUpperCase() ?? null;
}

export function nombreLegible(nombreArchivo: string): string {
  return path.parse(nombreArchivo).name
    .replace(/R\d+/i, '')
    .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, '$1 $2')
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .join(' ');
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const REGLAS: Record<keyof Columnas, Array<[RegExp, number]>> = {
  id: [[/\bid\b/, 5], [/^(n°|nº|no\.?|nro\.?|numero|codigo|cod\.?)\s*(de\s*)?(caso|cp)\b/, 4], [/^(codigo|cod\.?|n°|nº|nro\.?)$/, 4], [/^caso$/, 2]],
  nombre: [[/nombre|titulo/, 4], [/descripcion/, 3], [/^caso( de)? prueba$/, 2], [/escenario/, 1]],
  pasos: [[/\bpasos\b|paso a paso|procedimiento|acciones/, 5], [/\bpaso\b/, 1]],
  esperado: [[/esperado/, 5], [/resultado/, 2]],
  datos: [[/datos de (entrada|prueba)|^datos$/, 5]],
};
const EXCLUIDOS = /critic|fecha|tester|observacion|evento|categor|prioridad|estado|proyecto|firma|requisito/;

function esNumeroDePaso(texto: string): boolean {
  return /^(n°|nº|no\.?|nro\.?|numero|#)\s*(de\s*)?paso\b/.test(texto);
}

function puntaje(encabezado: string, campo: keyof Columnas): number {
  const texto = normalizar(encabezado);
  if (EXCLUIDOS.test(texto) || esNumeroDePaso(texto)) return 0;
  return Math.max(0, ...REGLAS[campo].filter(([regla]) => regla.test(texto)).map(([, valor]) => valor));
}

export function detectarColumnas(encabezados: Array<[columna: string, texto: string]>): Columnas {
  const candidatos = encabezados.flatMap(([columna, texto], orden) => (Object.keys(REGLAS) as Array<keyof Columnas>)
    .map((campo) => ({ columna, campo, valor: puntaje(texto, campo), orden })))
    .filter((candidato) => candidato.valor > 0)
    .sort((primero, segundo) => segundo.valor - primero.valor || primero.orden - segundo.orden);
  const columnas: Columnas = {};
  const usadas = new Set<string>();
  for (const { columna, campo } of candidatos) {
    if (columnas[campo] || usadas.has(columna)) continue;
    columnas[campo] = columna;
    usadas.add(columna);
  }
  return columnas;
}

function puntajeDeFila(celdas: Array<[string, string]>): number {
  const detectadas = detectarColumnas(celdas);
  if (!detectadas.id || !(detectadas.nombre || detectadas.pasos || detectadas.esperado)) return 0;
  return Object.keys(detectadas).length;
}

function valorDe(fila: Fila, columna: string | undefined): string {
  return columna ? fila.celdas.find(([letra]) => letra === columna)?.[1] ?? '' : '';
}

function numerado(numero: string, texto: string): string {
  return numero && !/^\d+\s*[.)-]/.test(texto) ? `${numero}. ${texto}` : texto;
}

export interface CasosDeLaHoja {
  columnas: Columnas;
  encabezados: Array<[columna: string, texto: string]>;
  casos: CasoExcel[];
}

export function casosDesdeHoja(filas: Fila[], guardadas: Columnas = {}): CasosDeLaHoja {
  let indiceEncabezado = -1;
  let mejorPuntaje = 0;
  filas.forEach((fila, indice) => {
    const valor = puntajeDeFila(fila.celdas);
    if (valor > mejorPuntaje) {
      mejorPuntaje = valor;
      indiceEncabezado = indice;
    }
  });
  const detectadas = indiceEncabezado >= 0 ? detectarColumnas(filas[indiceEncabezado].celdas) : {};
  const columnas: Columnas = { ...detectadas, ...guardadas };
  const encabezados = indiceEncabezado >= 0 ? filas[indiceEncabezado].celdas : filas[0]?.celdas ?? [];
  if (!columnas.id) return { columnas, encabezados, casos: [] };
  const columnaNumero = encabezados.find(([, texto]) => esNumeroDePaso(normalizar(texto)))?.[0];
  const casos: Array<CasoExcel & { listaPasos: string[]; listaEsperados: string[]; listaDatos: string[] }> = [];
  for (const fila of filas.slice(indiceEncabezado + 1)) {
    const id = valorDe(fila, columnas.id);
    const esTotal = fila.celdas.some(([, texto]) => /^(sub)?totale?s?\b/.test(normalizar(texto)));
    if (esTotal) break;
    if (/\d/.test(id) && id.length <= 40) {
      casos.push({ id, nombre: valorDe(fila, columnas.nombre), pasos: '', esperado: '', listaPasos: [], listaEsperados: [], listaDatos: [] });
    }
    const actual = casos.at(-1);
    if (!actual) continue;
    const numero = valorDe(fila, columnaNumero);
    const paso = valorDe(fila, columnas.pasos);
    const esperado = valorDe(fila, columnas.esperado);
    if (paso) actual.listaPasos.push(numerado(numero, paso));
    if (esperado) actual.listaEsperados.push(numerado(numero, esperado));
    const dato = valorDe(fila, columnas.datos);
    if (dato) actual.listaDatos.push(numerado(numero, dato));
  }
  return {
    columnas,
    encabezados,
    casos: casos.map(({ listaPasos, listaEsperados, listaDatos, ...caso }) => ({
      ...caso, pasos: listaPasos.join('\n'), esperado: listaEsperados.join('\n'), ...(listaDatos.length ? { datos: listaDatos.join('\n') } : {}),
    })),
  };
}

export function carpetaDelRequerimiento(requerimiento: string): string {
  if (!/^[\w-]+$/.test(requerimiento)) throw new ErrorDeUsuario(`Requerimiento no válido: ${requerimiento}`);
  return resolverRutaSegura(`planillas/${requerimiento}`);
}

export function excelDelRequerimiento(requerimiento: string): string | null {
  const carpeta = carpetaDelRequerimiento(requerimiento);
  if (!fs.existsSync(carpeta)) return null;
  const excel = fs.readdirSync(carpeta)
    .filter((archivo) => EXTENSIONES_EXCEL.includes(path.extname(archivo).toLowerCase()) && !archivo.startsWith('~$'))
    .map((archivo) => ({ archivo, fecha: fs.statSync(path.join(carpeta, archivo)).mtimeMs }))
    .sort((primero, segundo) => segundo.fecha - primero.fecha)[0]?.archivo;
  return excel ? path.join(carpeta, excel) : null;
}

export function columnasGuardadas(requerimiento: string): Columnas {
  const ruta = path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_COLUMNAS);
  return fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, 'utf-8')) as Columnas : {};
}

export function guardarColumnas(requerimiento: string, columnas: Columnas): void {
  fs.writeFileSync(path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_COLUMNAS), JSON.stringify(columnas, null, 2));
}

export function leerCasos(requerimiento: string): CasosDeLaHoja & { archivo: string | null; hoja: string; urls: string[] } {
  const excel = excelDelRequerimiento(requerimiento);
  const documento = path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_CASOS);
  if (fs.existsSync(documento) && (!excel || fs.statSync(documento).mtimeMs >= fs.statSync(excel).mtimeMs)) {
    const { origen, casos } = JSON.parse(fs.readFileSync(documento, 'utf-8')) as { origen?: string; casos?: CasoExcel[] };
    return { archivo: origen ?? ARCHIVO_CASOS, hoja: '', columnas: {}, encabezados: [], casos: casos ?? [], urls: [] };
  }
  if (!excel) return { archivo: null, hoja: '', columnas: {}, encabezados: [], casos: [], urls: [] };
  return casosDelExcel(excel, columnasGuardadas(requerimiento));
}

export function urlsDeFilas(filas: Fila[]): string[] {
  const conteo = new Map<string, number>();
  for (const fila of filas) {
    for (const [, texto] of fila.celdas) {
      for (const [encontrada] of texto.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
        const url = encontrada.replace(/[.,;)]+$/, '');
        conteo.set(url, (conteo.get(url) ?? 0) + 1);
      }
    }
  }
  return [...conteo.entries()].sort((primera, segunda) => segunda[1] - primera[1]).map(([url]) => url);
}

export function casosDelExcel(excel: string, guardadas: Columnas = {}): CasosDeLaHoja & { archivo: string; hoja: string; urls: string[] } {
  let mejor: CasosDeLaHoja & { hoja: string } = { hoja: '', columnas: {}, encabezados: [], casos: [] };
  const filasDeTodas: Fila[] = [];
  for (const hoja of leerHojas(excel)) {
    const filas = hoja.leerFilas();
    filasDeTodas.push(...filas);
    const resultado = casosDesdeHoja(filas, guardadas);
    if (!mejor.hoja || resultado.casos.length > mejor.casos.length) mejor = { hoja: hoja.nombre, ...resultado };
  }
  return { archivo: path.basename(excel), ...mejor, urls: urlsDeFilas(filasDeTodas) };
}

export function claveEscenario(rutaFeature: string, titulo: string): string {
  return `${rutaFeature} › ${titulo}`;
}

export function estadoDelCaso(caso: CasoExcel, escenarios: EscenarioEnDisco[], resultados: EstadoUi): EstadoCaso {
  const tag = `@${caso.id}`.toLowerCase();
  const propios = escenarios.filter((escenario) => escenario.tags.some((etiqueta) => etiqueta.toLowerCase() === tag));
  if (propios.length === 0) return 'sin escenario';
  const tieneTag = (nombre: string): boolean => propios.some((escenario) => escenario.tags.includes(nombre));
  if (tieneTag('@NoAutomatizable')) return 'no automatizable';
  if (tieneTag('@DefectoConocido')) return 'defecto conocido';
  if (propios.some((escenario) => escenario.pasosSinDefinir > 0)) return 'falta automatizar';
  const ultimos = propios.map((escenario) => resultados[claveEscenario(escenario.rutaFeature, escenario.titulo)]?.resultado);
  if (ultimos.some((resultado) => resultado && resultado !== 'passed' && resultado !== 'skipped')) return 'falló';
  if (ultimos.every((resultado) => resultado === 'passed')) return 'pasó';
  return 'sin ejecutar';
}
