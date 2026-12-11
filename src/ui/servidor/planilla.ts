import { conIdsEstables, type Registrado } from './cambios';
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
  filaInicio?: string;
}

type Campo = Exclude<keyof Columnas, 'filaInicio'>;

export interface CasoExcel {
  id: string;
  nombre: string;
  pasos: string;
  esperado: string;
  datos?: string;
  pista?: string;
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
const ARCHIVO_PISTAS = 'pistas.json';
const EXTENSIONES_EXCEL = ['.xlsx', '.xlsm', '.csv'];

export function requerimientoDelNombre(nombreArchivo: string): string {
  const nombre = path.parse(path.basename(nombreArchivo)).name;
  const codigo = /(?<![A-Za-z])R\d+/i.exec(nombre)?.[0];
  if (codigo) return codigo.toUpperCase();
  return nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^[\d\s_.-]+/, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .slice(0, 48)
    .replace(/^-+|-+$/g, '') || 'plan';
}

export function idDeCaso(id: string): string {
  return /^\d+$/.test(id) ? `CP${id.padStart(3, '0')}` : id;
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

const REGLAS: Record<Campo, Array<[RegExp, number]>> = {
  id: [[/\bid\b/, 5], [/^(n°|nº|no\.?|nro\.?|numero|codigo|cod\.?)\s*(de\s*)?(caso|cp)\b/, 4], [/^(codigo|cod\.?|n°|nº|nro\.?)$/, 4], [/^caso$/, 2]],
  nombre: [[/nombre|titulo|\btitle\b|^name$|test( case)? name/, 4], [/descripcion|description|summary/, 3], [/^caso( de)? prueba$/, 2], [/escenario|scenario|^test case$/, 1]],
  pasos: [[/\bpasos\b|paso a paso|procedimiento|acciones|^accion$|\bsteps\b|^actions?$/, 5], [/\bpaso\b|\bstep\b/, 1]],
  esperado: [[/esperado|expected|se espera/, 5], [/resultado|\bresult\b/, 2]],
  datos: [[/datos de (entrada|prueba)|^datos$|(test|input) data|^data$/, 5]],
};
const EXCLUIDOS = /critic|fecha|tester|observacion|evento|categor|prioridad|estado|proyecto|firma|requisito/;

function esNumeroDePaso(texto: string): boolean {
  return /^(n°|nº|no\.?|nro\.?|numero|#)\s*(de\s*)?paso\b/.test(texto);
}

function puntaje(encabezado: string, campo: Campo): number {
  const texto = normalizar(encabezado);
  if (EXCLUIDOS.test(texto) || esNumeroDePaso(texto)) return 0;
  return Math.max(0, ...REGLAS[campo].filter(([regla]) => regla.test(texto)).map(([, valor]) => valor));
}

export function detectarColumnas(encabezados: Array<[columna: string, texto: string]>): Columnas {
  const candidatos = encabezados.flatMap(([columna, texto], orden) => (Object.keys(REGLAS) as Campo[])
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

function conSubencabezado(filas: Fila[], indice: number): { celdas: Fila['celdas']; altura: number } {
  const arriba = filas[indice];
  const abajo = filas[indice + 1];
  const simple = { celdas: arriba.celdas, altura: 1 };
  const detectadas = detectarColumnas(arriba.celdas);
  if (!detectadas.id || !abajo || abajo.numero !== arriba.numero + 1) return simple;
  if (valorDe(abajo, detectadas.id) || abajo.celdas.some(([, texto]) => texto.length > 40)) return simple;
  const celdas = [...new Map([...arriba.celdas, ...abajo.celdas])]
    .sort(([primera], [segunda]) => primera.length - segunda.length || primera.localeCompare(segunda));
  return Object.keys(detectarColumnas(celdas)).length > Object.keys(detectadas).length ? { celdas, altura: 2 } : simple;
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

function sinRepetir(id: string, casos: Array<{ id: string }>): string {
  let libre = id;
  for (let vez = 2; casos.some((caso) => caso.id === libre); vez++) libre = `${id}-${vez}`;
  return libre;
}

export function casosDesdeHoja(filas: Fila[], guardadas: Columnas = {}): CasosDeLaHoja {
  let indiceEncabezado = -1;
  let mejorPuntaje = 0;
  const inicio = Number(guardadas.filaInicio) || 0;
  filas.forEach((fila, indice) => {
    if (inicio && fila.numero >= inicio) return;
    const valor = puntajeDeFila(conSubencabezado(filas, indice).celdas);
    if (valor > mejorPuntaje) {
      mejorPuntaje = valor;
      indiceEncabezado = indice;
    }
  });
  if (indiceEncabezado < 0) {
    filas.forEach((fila, indice) => {
      if (indiceEncabezado >= 0 || (inicio && fila.numero >= inicio)) return;
      const detectadas = detectarColumnas(fila.celdas);
      if (detectadas.pasos && (detectadas.nombre || detectadas.esperado)) indiceEncabezado = indice;
    });
  }
  const cabecera = indiceEncabezado >= 0 ? conSubencabezado(filas, indiceEncabezado) : undefined;
  const detectadas = cabecera ? detectarColumnas(cabecera.celdas) : {};
  const columnas: Columnas = { ...detectadas, ...guardadas };
  const encabezados = cabecera?.celdas ?? filas[0]?.celdas ?? [];
  const sinId = !columnas.id;
  if (sinId && !(columnas.nombre || columnas.pasos)) return { columnas, encabezados, casos: [] };
  const columnaNumero = encabezados.find(([, texto]) => esNumeroDePaso(normalizar(texto)))?.[0];
  const casos: Array<CasoExcel & { listaPasos: string[]; listaEsperados: string[]; listaDatos: string[] }> = [];
  const cuerpo = inicio ? filas.filter((fila) => fila.numero >= inicio) : filas.slice(cabecera ? indiceEncabezado + cabecera.altura : sinId ? 1 : 0);
  for (const fila of cuerpo) {
    const id = valorDe(fila, columnas.id);
    const esTotal = fila.celdas.some(([, texto]) => /^(sub)?totale?s?\b/.test(normalizar(texto)));
    if (esTotal) break;
    const empieza = sinId ? Boolean(valorDe(fila, columnas.nombre || columnas.pasos)) : /\d/.test(id) && id.length <= 40;
    const previo = casos.at(-1);
    const sigue = !sinId && previo && previo.id === idDeCaso(id) && [previo.nombre, ''].includes(valorDe(fila, columnas.nombre));
    if (empieza && !sigue) {
      casos.push({ id: sinRepetir(idDeCaso(sinId ? String(casos.length + 1) : id), casos), nombre: valorDe(fila, columnas.nombre) || (sinId ? valorDe(fila, columnas.pasos).split('\n')[0].slice(0, 80) : ''), pasos: '', esperado: '', listaPasos: [], listaEsperados: [], listaDatos: [] });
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

export function leerPistas(requerimiento: string): Record<string, string> {
  const ruta = path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_PISTAS);
  return fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, 'utf-8')) as Record<string, string> : {};
}

export function guardarPista(requerimiento: string, id: string, texto: string): void {
  const pistas = leerPistas(requerimiento);
  if (texto.trim()) pistas[id] = texto.trim().slice(0, 1000);
  else delete pistas[id];
  fs.writeFileSync(path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_PISTAS), JSON.stringify(pistas, null, 2));
}

export function leerCasos(requerimiento: string): CasosDeLaHoja & { archivo: string | null; hoja: string; urls: string[] } {
  const excel = excelDelRequerimiento(requerimiento);
  const documento = path.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_CASOS);
  if (fs.existsSync(documento) && (!excel || fs.statSync(documento).mtimeMs >= fs.statSync(excel).mtimeMs)) {
    const { origen, casos } = JSON.parse(fs.readFileSync(documento, 'utf-8')) as { origen?: string; casos?: CasoExcel[] };
    return { archivo: origen ?? ARCHIVO_CASOS, hoja: '', columnas: {}, encabezados: [], casos: (casos ?? []).map((caso) => ({ ...caso, id: idDeCaso(caso.id) })), urls: [] };
  }
  if (!excel) return { archivo: null, hoja: '', columnas: {}, encabezados: [], casos: [], urls: [] };
  return lecturaDelPlan(requerimiento, excel, columnasGuardadas(requerimiento));
}

export function lecturaDelPlan(requerimiento: string, excel: string, columnas: Columnas) {
  const lectura = casosDelExcel(excel, columnas);
  return lectura.columnas.id ? lectura : { ...lectura, casos: conIdsEstables(lectura.casos, leerRegistro(requerimiento)).casos };
}

function leerRegistro(requerimiento: string): Registrado[] {
  const ruta = path.join(carpetaDelRequerimiento(requerimiento), 'ids.json');
  return fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, 'utf-8')) as Registrado[] : [];
}

export function fijarIds(requerimiento: string): void {
  const excel = excelDelRequerimiento(requerimiento);
  if (!excel) return;
  const { columnas, casos } = casosDelExcel(excel, columnasGuardadas(requerimiento));
  if (columnas.id || !casos.length) return;
  fs.writeFileSync(path.join(carpetaDelRequerimiento(requerimiento), 'ids.json'), JSON.stringify(conIdsEstables(casos, leerRegistro(requerimiento)).registro, null, 2));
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

const valorDeLaHoja = ({ casos, columnas }: CasosDeLaHoja): number => casos.length + (casos.length && columnas.id ? 100_000 : 0);

export function textoDeHojas(excel: string): string {
  return leerHojas(excel).map((hoja) => `# ${hoja.nombre}\n${hoja.leerFilas().map((fila) => fila.celdas.map(([columna, valor]) => `${columna}=${valor}`).join('\t')).join('\n')}`).join('\n\n').slice(0, 300_000);
}

export function casosDelExcel(excel: string, guardadas: Columnas = {}): CasosDeLaHoja & { archivo: string; hoja: string; urls: string[] } {
  let mejor: CasosDeLaHoja & { hoja: string } = { hoja: '', columnas: {}, encabezados: [], casos: [] };
  const filasDeTodas: Fila[] = [];
  for (const hoja of leerHojas(excel)) {
    const filas = hoja.leerFilas();
    filasDeTodas.push(...filas);
    const resultado = casosDesdeHoja(filas, guardadas);
    if (!mejor.hoja || valorDeLaHoja(resultado) > valorDeLaHoja(mejor)) mejor = { hoja: hoja.nombre, ...resultado };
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
