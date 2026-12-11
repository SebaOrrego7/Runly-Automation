import * as fs from 'node:fs';
import * as path from 'node:path';
import { entradasZip, leerHojas } from '../../../plantilla/src/utilidades/xlsx';
import { RAIZ } from './archivos';
import { comandoClaude } from './asistente';
import { llamarAClaude } from './claude';
import { perfilExistente } from './existente';
import { clavesDeFilas, clavesEnTexto, guardarClaves, ocultarClaves } from './secretos';
import { ARCHIVO_CASOS, carpetaDelRequerimiento, type CasoExcel, excelDelRequerimiento, requerimientoDelNombre, textoDeHojas } from './planilla';
import { type Enrutador, ErrorDeUsuario, leerCuerpo, responderJson } from './rutas';

export const EXTENSIONES_DOCUMENTO = ['.pdf', '.docx', '.csv', '.md', '.txt', '.json', '.html', '.png', '.jpg', '.jpeg'];
const DIR_BASE = fs.existsSync(path.join(__dirname, 'formatos')) ? path.join(__dirname, 'formatos') : path.join(__dirname, '..', 'formatos');
const DIR_LOCAL = path.join(RAIZ, '.runly', 'formatos');
const ESPERA_MAXIMA = 5 * 60_000;

export interface Formato {
  id: string;
  nombre: string;
  descripcion: string;
  origen: 'base' | 'local';
  ruta: string;
}

function leerFormatos(carpeta: string, origen: Formato['origen']): Formato[] {
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta).filter((archivo) => archivo.endsWith('.md')).sort().map((archivo) => {
    const texto = fs.readFileSync(path.join(carpeta, archivo), 'utf-8');
    const campo = (nombre: string): string => new RegExp(`^${nombre}:\\s*(.+)$`, 'm').exec(texto)?.[1].trim() ?? '';
    const id = path.basename(archivo, '.md');
    return { id, nombre: campo('nombre') || id, descripcion: campo('descripcion'), origen, ruta: path.join(carpeta, archivo) };
  });
}

export function listarFormatos(): Formato[] {
  const locales = leerFormatos(DIR_LOCAL, 'local');
  return [...leerFormatos(DIR_BASE, 'base').filter((base) => !locales.some((local) => local.id === base.id)), ...locales];
}

export function textoDeDocx(docx: Buffer): string {
  const xml = entradasZip(docx).get('word/document.xml')?.().toString('utf-8');
  if (!xml) throw new ErrorDeUsuario('El archivo no parece un Word (.docx) válido.');
  return xml.replace(/<\/w:p>/g, '\n').replace(/<\/w:tc>/g, ' | ').replace(/<\/w:tr>/g, '\n').replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function textoLimpio(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : Array.isArray(valor) ? valor.map(String).join('\n') : '';
}

export function casosValidados(crudo: unknown): CasoExcel[] {
  const lista = (crudo as { casos?: unknown })?.casos;
  if (!Array.isArray(lista)) return [];
  return lista.map((caso: Record<string, unknown>) => ({
    id: textoLimpio(caso?.id), nombre: textoLimpio(caso?.nombre), pasos: textoLimpio(caso?.pasos), esperado: textoLimpio(caso?.esperado),
    ...(textoLimpio(caso?.datos) ? { datos: textoLimpio(caso.datos) } : {}),
  })).filter((caso) => /\d/.test(caso.id) && caso.id.length <= 40);
}

export function exigirDocumentoSano(extension: string, cuerpo: Buffer): void {
  if (!cuerpo.length) throw new ErrorDeUsuario('El archivo está vacío.');
  const empieza = (...bytes: number[]): boolean => bytes.every((byte, indice) => cuerpo[indice] === byte);
  const sano = extension === '.pdf' ? cuerpo.subarray(0, 5).toString('latin1') === '%PDF-' && cuerpo.subarray(-2048).includes('%%EOF')
    : extension === '.png' ? empieza(0x89, 0x50, 0x4e, 0x47)
    : ['.jpg', '.jpeg'].includes(extension) ? empieza(0xff, 0xd8, 0xff)
    : extension === '.docx' ? Boolean(textoDeDocx(cuerpo))
    : Boolean(cuerpo.toString('utf-8').trim());
  if (!sano) throw new ErrorDeUsuario(`El archivo está dañado o no es un ${extension}. Ábrelo, guárdalo de nuevo y vuelve a subirlo.`);
}

export async function conRespaldo<T>(archivo: string, accion: () => Promise<T>): Promise<T> {
  const previo = fs.existsSync(archivo) ? fs.readFileSync(archivo) : null;
  fs.rmSync(archivo, { force: true });
  try {
    return await accion();
  } catch (error) {
    if (previo) fs.writeFileSync(archivo, previo);
    else fs.rmSync(archivo, { force: true });
    throw error;
  }
}

async function pedirAClaude(comando: string[], entrada: string): Promise<void> {
  const { codigo, errores } = await llamarAClaude(comando, { modelo: 'sonnet', herramientas: 'Read,Write,Glob', escribe: true, entrada, cwd: RAIZ, limite: ESPERA_MAXIMA });
  if (codigo !== 0) throw new ErrorDeUsuario(errores || 'Claude no pudo leer el documento. Revisa que tengas la sesión iniciada.', 502);
}

function instrucciones(relativa: string, requerimiento: string, formatos: Formato[]): string {
  const lista = formatos.map((formato) => `- ${formato.id}: ${formato.descripcion} (receta: ${path.relative(RAIZ, formato.ruta).replace(/\\/g, '/')})`).join('\n');
  return `Eres el lector de documentos de Runly. Convierte el documento "${relativa}" en casos de prueba.

Formatos que ya se conocen:
${lista}

1. Si alguno encaja con el documento, lee su receta y síguela.
2. Si ninguno encaja, extrae igual y crea una receta nueva en .runly/formatos/<id-corto-en-minusculas>.md con el mismo formato de las demás (encabezado con nombre y descripcion, y las secciones "Cómo reconocerlo" y "Cómo extraer"). La receta describe solo la estructura del formato: nada de datos reales, nombres de personas, URLs ni contenido del documento.
3. Escribe planillas/${requerimiento}/${ARCHIVO_CASOS} con este JSON: {"formato":"<id de la receta usada o creada>","casos":[{"id":"","nombre":"","pasos":"","esperado":"","datos":""}]}. En pasos y esperado, una línea por paso, numerada ("1. ..."). Si el documento no trae códigos de caso, usa CP001, CP002...
4. No modifiques nada más. Responde solo "listo".`;
}

export function copiaSinClaves(origen: string, texto: string, raiz: string = RAIZ): string {
  const destino = path.join(path.dirname(origen), `${path.parse(origen).name}.texto.txt`);
  guardarClaves(raiz, clavesEnTexto(texto), raiz === RAIZ && Boolean(perfilExistente()));
  fs.writeFileSync(destino, ocultarClaves(raiz, texto), 'utf-8');
  return destino;
}

async function extraerCasos(requerimiento: string, nombre: string, leer: string, comando: string[]) {
  const carpeta = carpetaDelRequerimiento(requerimiento);
  const destino = path.join(carpeta, ARCHIVO_CASOS);
  return conRespaldo(destino, () => leerConReceta(requerimiento, nombre, leer, destino, comando));
}

async function leerConReceta(requerimiento: string, nombre: string, leer: string, destino: string, comando: string[]) {
  const antes = listarFormatos();
  await pedirAClaude(comando, instrucciones(path.relative(RAIZ, leer).replace(/\\/g, '/'), requerimiento, antes));
  if (!fs.existsSync(destino)) throw new ErrorDeUsuario('Claude no encontró casos en el documento. Revisa que sean casos de prueba, o súbelo como Excel.', 422);
  const datos = JSON.parse(fs.readFileSync(destino, 'utf-8')) as { formato?: string };
  const casos = casosValidados(datos);
  if (casos.length === 0) throw new ErrorDeUsuario('No se encontraron casos de prueba en el documento.', 422);
  fs.writeFileSync(destino, JSON.stringify({ origen: nombre, formato: datos.formato ?? '', casos }, null, 2));
  const usado = listarFormatos().find((formato) => formato.id === datos.formato);
  return {
    requerimiento, archivo: nombre, origen: 'documento', total: casos.length, casos,
    formato: usado ? { id: usado.id, nombre: usado.nombre, nuevo: !antes.some((formato) => formato.id === usado.id) } : null,
  };
}

export function registrarFormatos(enrutador: Enrutador): void {
  enrutador.ruta('POST', '/api/requerimientos/subir-documento', async ({ req }, res) => {
    const crudo = req.headers['x-nombre-archivo'];
    const nombre = path.basename(decodeURIComponent(Array.isArray(crudo) ? crudo[0] : crudo ?? ''));
    const extension = path.extname(nombre).toLowerCase();
    if (!nombre || !EXTENSIONES_DOCUMENTO.includes(extension)) {
      throw new ErrorDeUsuario(`No sé leer ese formato. Prueba con ${EXTENSIONES_DOCUMENTO.join(', ')} o un Excel.`, 415);
    }
    const requerimiento = String(req.headers['x-requerimiento'] ?? '').trim().toUpperCase() || requerimientoDelNombre(nombre);
    const cuerpo = await leerCuerpo(req);
    exigirDocumentoSano(extension, cuerpo);
    const comando = comandoClaude();
    if (!comando) throw new ErrorDeUsuario('Este formato necesita a Claude y no está instalado en este equipo.', 409, { necesitaClaude: true });
    const carpeta = carpetaDelRequerimiento(requerimiento);
    const nueva = !fs.existsSync(carpeta);
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, nombre), cuerpo);
    const original = path.join(carpeta, nombre);
    const conImagen = ['.pdf', '.png', '.jpg', '.jpeg'].includes(extension);
    const leer = conImagen ? original : copiaSinClaves(original, extension === '.docx' ? textoDeDocx(cuerpo) : cuerpo.toString('utf-8'));
    try {
      responderJson(res, 200, await extraerCasos(requerimiento, nombre, leer, comando));
    } catch (error) {
      if (nueva) fs.rmSync(carpeta, { recursive: true, force: true });
      throw error;
    }
  });

  enrutador.ruta('POST', '/api/requerimientos/:req/leer-con-claude', async ({ parametros }, res) => {
    const excel = excelDelRequerimiento(parametros.req);
    if (!excel) throw new ErrorDeUsuario('No hay un Excel ni un CSV en este plan.', 404);
    const comando = comandoClaude();
    if (!comando) throw new ErrorDeUsuario('Para esto hace falta Claude y no está instalado en este equipo.', 409, { necesitaClaude: true });
    guardarClaves(RAIZ, leerHojas(excel).flatMap((hoja) => clavesDeFilas(hoja.leerFilas())), Boolean(perfilExistente()));
    const leer = copiaSinClaves(excel, textoDeHojas(excel));
    responderJson(res, 200, await extraerCasos(parametros.req, path.basename(excel), leer, comando));
  });
}
