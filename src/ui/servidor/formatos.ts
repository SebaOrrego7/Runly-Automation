import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { entradasZip } from '../../../plantilla/src/utilidades/xlsx';
import { RAIZ } from './archivos';
import { comandoClaude } from './asistente';
import { ARCHIVO_CASOS, carpetaDelRequerimiento, type CasoExcel, requerimientoDelNombre } from './planilla';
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

function pedirAClaude(comando: string[], entrada: string): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const [programa, ...base] = comando;
    const herramientas = 'Read,Write,Glob';
    const proceso = spawn(programa, [...base, '-p', '--model', 'sonnet', '--permission-mode', 'acceptEdits', '--setting-sources', 'project',
      '--disable-slash-commands', '--tools', herramientas, '--allowedTools', herramientas, '--strict-mcp-config'], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0' } });
    let errores = '';
    const limite = setTimeout(() => proceso.kill(), ESPERA_MAXIMA);
    proceso.stderr?.on('data', (parte: Buffer) => { errores = (errores + parte.toString()).slice(-1500); });
    proceso.on('error', (fallo) => { clearTimeout(limite); rechazar(new ErrorDeUsuario(fallo.message, 500)); });
    proceso.on('close', (codigo) => {
      clearTimeout(limite);
      if (codigo === 0) resolver();
      else rechazar(new ErrorDeUsuario(errores.trim() || 'Claude no pudo leer el documento. Revisa que tengas la sesión iniciada.', 502));
    });
    proceso.stdin?.end(entrada);
  });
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

export function registrarFormatos(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/formatos', (_pedido, res) => {
    responderJson(res, 200, { formatos: listarFormatos().map(({ ruta: _ruta, ...formato }) => formato) });
  });

  enrutador.ruta('POST', '/api/requerimientos/subir-documento', async ({ req }, res) => {
    const crudo = req.headers['x-nombre-archivo'];
    const nombre = path.basename(decodeURIComponent(Array.isArray(crudo) ? crudo[0] : crudo ?? ''));
    const extension = path.extname(nombre).toLowerCase();
    if (!nombre || !EXTENSIONES_DOCUMENTO.includes(extension)) {
      throw new ErrorDeUsuario(`No sé leer ese formato. Prueba con ${EXTENSIONES_DOCUMENTO.join(', ')} o un Excel.`, 415);
    }
    const requerimiento = String(req.headers['x-requerimiento'] ?? '').trim().toUpperCase() || requerimientoDelNombre(nombre);
    const cuerpo = await leerCuerpo(req);
    if (!requerimiento) throw new ErrorDeUsuario('No se encontró el requerimiento en el nombre del archivo.', 422, { pideRequerimiento: true });
    const comando = comandoClaude();
    if (!comando) throw new ErrorDeUsuario('Este formato necesita a Claude y no está instalado en este equipo.', 409, { necesitaClaude: true });
    const carpeta = carpetaDelRequerimiento(requerimiento);
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, nombre), cuerpo);
    let leer = path.join(carpeta, nombre);
    if (extension === '.docx') {
      leer = path.join(carpeta, `${path.parse(nombre).name}.texto.txt`);
      fs.writeFileSync(leer, textoDeDocx(cuerpo), 'utf-8');
    }
    const destino = path.join(carpeta, ARCHIVO_CASOS);
    fs.rmSync(destino, { force: true });
    const antes = listarFormatos();
    await pedirAClaude(comando, instrucciones(path.relative(RAIZ, leer).replace(/\\/g, '/'), requerimiento, antes));
    if (!fs.existsSync(destino)) throw new ErrorDeUsuario('Claude no encontró casos en el documento. Revisa que sean casos de prueba, o súbelo como Excel.', 422);
    const datos = JSON.parse(fs.readFileSync(destino, 'utf-8')) as { formato?: string };
    const casos = casosValidados(datos);
    if (casos.length === 0) {
      fs.rmSync(destino, { force: true });
      throw new ErrorDeUsuario('No se encontraron casos de prueba en el documento.', 422);
    }
    fs.writeFileSync(destino, JSON.stringify({ origen: nombre, formato: datos.formato ?? '', casos }, null, 2));
    const usado = listarFormatos().find((formato) => formato.id === datos.formato);
    responderJson(res, 200, {
      requerimiento, archivo: nombre, origen: 'documento', total: casos.length, casos,
      formato: usado ? { id: usado.id, nombre: usado.nombre, nuevo: !antes.some((formato) => formato.id === usado.id) } : null,
    });
  });
}
