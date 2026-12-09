import * as fs from 'node:fs';
import * as path from 'node:path';
import PDFDocument from 'pdfkit';
import type { EstadoPrueba } from './allureEvidencia';

const DIR_IMG = path.join(process.cwd(), 'src', 'resources', 'img');

export const COLOR_PASSED = '#008000';
export const COLOR_FAILED = '#C80000';
export const COLOR_PASSED_BG = '#E0F7E0';
export const COLOR_FAILED_BG = '#FCE0E0';
export const COLOR_GRIS_BG = '#EBEBEB';
export const COLOR_ESCENARIO_BG = '#DDE3EC';
export const COLOR_FILA_ALTERNA = '#F5F5F5';
export const COLOR_ENCABEZADO_TABLA = '#3C3C3C';
export const COLOR_BORDE = '#000000';
export const COLOR_BORDE_SUAVE = '#D2D2D2';
export const COLOR_TEXTO = '#000000';
export const COLOR_GRIS = '#808080';
export const COLOR_GRIS_OSCURO = '#404040';
export const COLOR_FRANJA = '#2B2F36';
export const COLOR_FRANJA_TEXTO = '#C8CDD4';
export const COLOR_FALLA_DETALLE_BG = '#FDF1F1';
export const COLOR_FALLA_TEXTO = '#8B0000';
export const COLOR_ENLACE = '#1F4FB0';

export const ANCHO_PAGINA = 595.28;
export const ALTO_PAGINA = 841.89;
export const MARGEN = 36;
export const MARGEN_SUPERIOR = 54;
export const ANCHO = ANCHO_PAGINA - 2 * MARGEN;
export const LIMITE_INFERIOR = ALTO_PAGINA - 42; // deja lugar al pie de página
const IMAGEN_WIDTH = 300;
const IMAGEN_HEIGHT = 250;
export const CALIDAD_JPEG = 85;
const TABLAS_POR_PAGINA = 3;

export const MAX_DESCRIPCION = 300;
export const MAX_DETALLE_TECNICO = 700;
const INICIO_EXCEPCION = /\b(?:[A-Za-z][A-Za-z0-9]*)?(?:Error|Exception)\b:/;

export const FUENTE = 'Helvetica';
export const FUENTE_NEGRITA = 'Helvetica-Bold';
export const FUENTE_CODIGO = 'Courier';

const COLUMNAS_PASOS = [6, 32, 42, 20].map((p) => ANCHO * p / 100);

export interface Registro {
  index: number;
  paso: string;
  descripcion: string;
  detalleTecnico: string | null;
  estado: EstadoPrueba;
  captura: Buffer | null;
  hora: Date;
}

export const aprobado = (e: EstadoPrueba): boolean => e === 'PASSED';

export type FilaPortada = [icono: string, etiqueta: string, valor: string];

export abstract class PdfBase {
  protected doc!: PDFKit.PDFDocument;
  protected y = MARGEN_SUPERIOR;
  protected tablasEnPagina = 0;

  protected async generar(ruta: string, dibujar: () => void): Promise<void> {
    this.doc = new PDFDocument({
      size: 'A4', bufferPages: true,
      margins: { top: MARGEN_SUPERIOR, bottom: 0, left: MARGEN, right: MARGEN },
    });
    const salida = fs.createWriteStream(ruta);
    const terminado = new Promise<void>((resolve, reject) => {
      salida.on('finish', () => resolve());
      salida.on('error', reject);
    });
    this.doc.pipe(salida);

    try {
      dibujar();
      this.dibujarPies();
    } catch (e) {
      console.error(e);
    }
    this.doc.end();
    await terminado.catch((e) => console.error(e));
  }

  protected nuevaPagina(): void {
    this.doc.addPage();
    this.y = MARGEN_SUPERIOR;
    this.tablasEnPagina = 0;
  }

  protected separador(): void {
    this.doc.save().lineWidth(0.5).strokeColor(COLOR_GRIS)
      .moveTo(MARGEN, this.y).lineTo(MARGEN + ANCHO, this.y).stroke().restore();
  }

  protected celda(x: number, y: number, ancho: number, alto: number, fondo: string, borde: string, grosor = 0.5): void {
    this.doc.save().lineWidth(grosor).rect(x, y, ancho, alto).fillAndStroke(fondo, borde).restore();
  }

  // ---- Portada ----

  protected dibujarPortada(filas: FilaPortada[], aprobada: boolean): void {
    const doc = this.doc;

    doc.font(FUENTE_NEGRITA).fontSize(20).fillColor(COLOR_TEXTO)
      .text('Reporte de Pruebas Automatizadas', MARGEN, this.y, { width: ANCHO, align: 'center', lineBreak: false });
    this.y = Math.max(this.y + 20 * 1.2 + 20, 28 + 84 + 16);

    this.separador();
    this.y += 10;
    filas.forEach(([icono, etiqueta, valor]) => this.filaPortada(icono, etiqueta, valor));

    // Sello de resultado en un recuadro, en la esquina superior derecha.
    const color = aprobada ? COLOR_PASSED : COLOR_FAILED;
    const ancho = 80;
    const alto = 84;
    const x = ANCHO_PAGINA - MARGEN - ancho;
    const y = 28;
    doc.save().lineWidth(1).roundedRect(x, y, ancho, alto, 6)
      .fillAndStroke(aprobada ? COLOR_PASSED_BG : COLOR_FAILED_BG, color).restore();
    doc.image(path.join(DIR_IMG, aprobada ? 'check.png' : 'xRed.png'), x + (ancho - 52) / 2, y + 8, { fit: [52, 52] });
    doc.font(FUENTE_NEGRITA).fontSize(11).fillColor(color)
      .text(aprobada ? 'APROBADO' : 'FALLIDO', x, y + 64, { width: ancho, align: 'center', lineBreak: false });
  }

  // Cada dato va con su icono, la etiqueta en gris pequeño y el valor grande en negrita.
  private filaPortada(icono: string, etiqueta: string, valor: string): void {
    const doc = this.doc;
    doc.image(path.join(DIR_IMG, icono), MARGEN + (ANCHO - 34) / 2, this.y, { fit: [34, 34] });
    this.y += 34 + 8;
    doc.font(FUENTE).fontSize(10).fillColor(COLOR_GRIS)
      .text(etiqueta.replace(/:$/, '').toUpperCase(), MARGEN, this.y, { width: ANCHO, align: 'center', characterSpacing: 1 });
    this.y = doc.y + 4;
    doc.font(FUENTE_NEGRITA).fontSize(15).fillColor(COLOR_TEXTO)
      .text(valor, MARGEN, this.y, { width: ANCHO, align: 'center' });
    this.y = doc.y + 16;
    this.separador();
    this.y += 16;
  }

  // ---- Resumen ----

  protected dibujarTituloResumen(titulo: string, subtitulo: string): void {
    const doc = this.doc;
    doc.font(FUENTE_NEGRITA).fontSize(18).fillColor(COLOR_TEXTO)
      .text(titulo, MARGEN, this.y, { width: ANCHO, align: 'center', lineBreak: false });
    this.y += 18 * 1.2 + 4;
    doc.font(FUENTE).fontSize(11).fillColor(COLOR_GRIS_OSCURO)
      .text(subtitulo, MARGEN, this.y, { width: ANCHO, align: 'center' });
    this.y = doc.y + 15;
  }

  protected dibujarIndicadores(etiquetas: [string, string, string], total: number, exitosos: number, duracion: string): void {
    const doc = this.doc;
    const fallidos = total - exitosos;
    const cajas: Array<[string, string, string, string]> = [
      [etiquetas[0], String(total), COLOR_GRIS_BG, COLOR_TEXTO],
      [etiquetas[1], String(exitosos), COLOR_PASSED_BG, COLOR_PASSED],
      [etiquetas[2], String(fallidos), fallidos > 0 ? COLOR_FAILED_BG : COLOR_GRIS_BG, fallidos > 0 ? COLOR_FAILED : COLOR_TEXTO],
      ['Duración', duracion, COLOR_GRIS_BG, COLOR_TEXTO],
    ];
    const anchoCaja = ANCHO / cajas.length;
    const altoCaja = 56;
    cajas.forEach(([etiqueta, valor, fondo, color], i) => {
      const x = MARGEN + i * anchoCaja;
      doc.save().lineWidth(0.5).rect(x, this.y, anchoCaja, altoCaja).fillAndStroke(fondo, COLOR_BORDE_SUAVE).restore();
      doc.font(FUENTE_NEGRITA).fontSize(16).fillColor(color)
        .text(valor, x, this.y + 10, { width: anchoCaja, align: 'center', lineBreak: false });
      doc.font(FUENTE).fontSize(9).fillColor(COLOR_GRIS_OSCURO)
        .text(etiqueta, x, this.y + 10 + 16 * 1.2 + 4, { width: anchoCaja, align: 'center', lineBreak: false });
    });
    this.y += altoCaja + 8;

    const altoBarra = 8;
    const anchoVerde = total > 0 ? ANCHO * exitosos / total : 0;
    doc.save().rect(MARGEN, this.y, ANCHO, altoBarra).fill(fallidos > 0 ? COLOR_FAILED : COLOR_PASSED)
      .rect(MARGEN, this.y, anchoVerde, altoBarra).fill(COLOR_PASSED).restore();
    this.y += altoBarra + 16;
  }

  protected dibujarFalla(titulo: string, motivo: string, destino: string): void {
    const doc = this.doc;
    const relleno = 10;
    const anchoTexto = ANCHO - 2 * relleno;
    doc.font(FUENTE_NEGRITA).fontSize(11);
    const altoTitulo = doc.heightOfString(titulo, { width: anchoTexto });
    doc.font(FUENTE).fontSize(10);
    const altoMotivo = doc.heightOfString(motivo, { width: anchoTexto });
    const alto = altoTitulo + 4 + altoMotivo + 2 * relleno;

    doc.save().lineWidth(1).roundedRect(MARGEN, this.y, ANCHO, alto, 4).fillAndStroke(COLOR_FAILED_BG, COLOR_FAILED).restore();
    doc.font(FUENTE_NEGRITA).fontSize(11).fillColor(COLOR_FAILED)
      .text(titulo, MARGEN + relleno, this.y + relleno, { width: anchoTexto, goTo: destino });
    doc.font(FUENTE).fontSize(10).fillColor(COLOR_TEXTO)
      .text(motivo, MARGEN + relleno, this.y + relleno + altoTitulo + 4, { width: anchoTexto });
    this.y += alto + 16;
  }

  protected encabezadoPasos(): void {
    let x = MARGEN;
    ['#', 'Paso', 'Descripción', 'Estado'].forEach((titulo, c) => {
      this.celda(x, this.y, COLUMNAS_PASOS[c], 24, COLOR_ENCABEZADO_TABLA, COLOR_BORDE_SUAVE);
      this.doc.font(FUENTE_NEGRITA).fontSize(10).fillColor('#FFFFFF')
        .text(titulo, x, this.y + 7, { width: COLUMNAS_PASOS[c], align: 'center', lineBreak: false });
      x += COLUMNAS_PASOS[c];
    });
    this.y += 24;
  }

  protected filaPaso(s: Registro, posicion: number, destino: string): void {
    const doc = this.doc;
    const columnas = COLUMNAS_PASOS;
    const textos = [String(s.index), truncar(s.paso, 60), truncar(descripcionResumen(s), 90)];
    doc.font(FUENTE).fontSize(9);
    const alto = Math.max(...textos.map((t, c) => doc.heightOfString(t, { width: columnas[c] - 10 }))) + 10;
    if (this.y + alto > LIMITE_INFERIOR) {
      this.nuevaPagina();
      this.encabezadoPasos();
    }
    const fondo = posicion % 2 === 1 ? COLOR_FILA_ALTERNA : '#FFFFFF';
    let x = MARGEN;
    textos.forEach((t, c) => {
      this.celda(x, this.y, columnas[c], alto, fondo, COLOR_BORDE_SUAVE);
      const conEnlace = c <= 1;
      doc.font(FUENTE).fontSize(9).fillColor(conEnlace ? COLOR_ENLACE : COLOR_TEXTO)
        .text(t, x + 5, this.y + 5, {
          width: columnas[c] - 10, align: c === 0 ? 'center' : 'left',
          ...(conEnlace ? { goTo: destino } : {}),
        });
      x += columnas[c];
    });
    const ok = aprobado(s.estado);
    this.celda(x, this.y, columnas[3], alto, ok ? COLOR_PASSED_BG : COLOR_FAILED_BG, COLOR_BORDE_SUAVE);
    doc.font(FUENTE_NEGRITA).fontSize(9).fillColor(ok ? COLOR_PASSED : COLOR_FAILED)
      .text(s.estado, x, this.y + (alto - 9 * 1.2) / 2, { width: columnas[3], align: 'center', lineBreak: false });
    this.y += alto;
  }

  // ---- Evidencias ----

  // Tabla de 3 columnas (Paso, Descripción, Status) y, debajo, la captura. Máximo 3 tablas por página.
  protected tablaEvidencia(s: Registro, destino: string): void {
    const doc = this.doc;
    const columnas = [35, 45, 20].map((p) => ANCHO * p / 100);
    const relleno = 6;
    const ok = aprobado(s.estado);

    const altoEtiqueta = 9 * 1.2;
    doc.font(FUENTE_NEGRITA).fontSize(11);
    const altoPaso = altoEtiqueta + doc.heightOfString(s.paso, { width: columnas[0] - 2 * relleno });
    doc.font(FUENTE).fontSize(11);
    let altoDescripcion = altoEtiqueta + doc.heightOfString(s.descripcion, { width: columnas[1] - 2 * relleno });
    const textoTecnico = s.detalleTecnico ?? '';
    const rellenoCaja = 5;
    const altoEtiquetaTecnica = 7 * 1.2 + 3;
    let altoCajaTecnica = 0;
    if (textoTecnico) {
      doc.font(FUENTE_CODIGO).fontSize(7.5);
      altoCajaTecnica = altoEtiquetaTecnica + doc.heightOfString(textoTecnico, { width: columnas[1] - 2 * relleno - 2 * rellenoCaja }) + 2 * rellenoCaja;
      altoDescripcion += 8 + altoCajaTecnica;
    }
    const altoHora = 8 * 1.2 + 3;
    const altoEstado = altoEtiqueta + 12 * 1.2 + altoHora;
    const altoFila1 = Math.max(altoPaso, altoDescripcion, altoEstado) + 2 * relleno;

    let anchoImagen = 0;
    let altoImagen = 0;
    if (s.captura && s.captura.length > 0) {
      const dim = (doc as unknown as { openImage(src: Buffer): { width: number; height: number } }).openImage(s.captura);
      const escala = Math.min(IMAGEN_WIDTH / dim.width, IMAGEN_HEIGHT / dim.height);
      anchoImagen = dim.width * escala;
      altoImagen = dim.height * escala;
    }
    const altoFila2 = (altoImagen || 11 * 1.2) + 10;

    if (this.tablasEnPagina >= TABLAS_POR_PAGINA || this.y + altoFila1 + altoFila2 > LIMITE_INFERIOR) {
      this.nuevaPagina();
    }

    const arriba = this.y;
    doc.addNamedDestination(destino, 'XYZ', MARGEN, arriba - 8, null);
    const colorBorde = ok ? COLOR_BORDE : COLOR_FAILED;
    const grosorBorde = ok ? 0.5 : 1.2;
    const textoCelda = (x: number, ancho: number, etiqueta: string, alto: number, alineacion: 'left' | 'center'): number => {
      doc.font(FUENTE_NEGRITA).fontSize(9).fillColor(COLOR_GRIS_OSCURO)
        .text(etiqueta, x + relleno, arriba + (altoFila1 - alto) / 2, { width: ancho - 2 * relleno, align: alineacion });
      return arriba + (altoFila1 - alto) / 2 + altoEtiqueta;
    };

    let x = MARGEN;
    this.celda(x, arriba, columnas[0], altoFila1, '#FFFFFF', colorBorde, grosorBorde);
    let yTexto = textoCelda(x, columnas[0], `Paso #${s.index}`, altoPaso, 'left');
    doc.font(FUENTE_NEGRITA).fontSize(11).fillColor(COLOR_TEXTO).text(s.paso, x + relleno, yTexto, { width: columnas[0] - 2 * relleno });

    x += columnas[0];
    this.celda(x, arriba, columnas[1], altoFila1, '#FFFFFF', colorBorde, grosorBorde);
    yTexto = textoCelda(x, columnas[1], 'Descripción', altoDescripcion, 'left');
    doc.font(FUENTE).fontSize(11).fillColor(COLOR_TEXTO).text(s.descripcion, x + relleno, yTexto, { width: columnas[1] - 2 * relleno });
    if (textoTecnico) {
      const yCaja = doc.y + 8;
      const anchoCaja = columnas[1] - 2 * relleno;
      doc.save().lineWidth(0.5).roundedRect(x + relleno, yCaja, anchoCaja, altoCajaTecnica, 3)
        .fillAndStroke(ok ? COLOR_GRIS_BG : COLOR_FALLA_DETALLE_BG, ok ? COLOR_BORDE_SUAVE : COLOR_FAILED).restore();
      doc.font(FUENTE_NEGRITA).fontSize(7).fillColor(ok ? COLOR_GRIS : COLOR_FAILED)
        .text('DETALLE TÉCNICO', x + relleno + rellenoCaja, yCaja + rellenoCaja, { width: anchoCaja - 2 * rellenoCaja, characterSpacing: 0.5 });
      doc.font(FUENTE_CODIGO).fontSize(7.5).fillColor(ok ? COLOR_GRIS_OSCURO : COLOR_FALLA_TEXTO)
        .text(textoTecnico, x + relleno + rellenoCaja, yCaja + rellenoCaja + altoEtiquetaTecnica, { width: anchoCaja - 2 * rellenoCaja });
    }

    x += columnas[1];
    this.celda(x, arriba, columnas[2], altoFila1, ok ? COLOR_PASSED_BG : COLOR_FAILED_BG, colorBorde, grosorBorde);
    yTexto = textoCelda(x, columnas[2], 'Status', altoEstado, 'center');
    doc.font(FUENTE_NEGRITA).fontSize(12).fillColor(ok ? COLOR_PASSED : COLOR_FAILED)
      .text(s.estado, x + relleno, yTexto, { width: columnas[2] - 2 * relleno, align: 'center', lineBreak: false });
    doc.font(FUENTE).fontSize(8).fillColor(COLOR_GRIS_OSCURO)
      .text(formatoHora(s.hora), x + relleno, yTexto + 12 * 1.2 + 3, { width: columnas[2] - 2 * relleno, align: 'center', lineBreak: false });

    const arribaImagen = arriba + altoFila1;
    this.celda(MARGEN, arribaImagen, ANCHO, altoFila2, '#FFFFFF', colorBorde, grosorBorde);
    if (s.captura && altoImagen) {
      const xImagen = MARGEN + (ANCHO - anchoImagen) / 2;
      doc.image(s.captura, xImagen, arribaImagen + 5, { width: anchoImagen, height: altoImagen });
      doc.save().lineWidth(0.5).rect(xImagen, arribaImagen + 5, anchoImagen, altoImagen)
        .stroke(ok ? COLOR_BORDE_SUAVE : COLOR_FAILED).restore();
    } else {
      doc.font(FUENTE).fontSize(11).fillColor(COLOR_TEXTO)
        .text('No se realizó captura.', MARGEN + relleno, arribaImagen + 5, { width: ANCHO - 2 * relleno });
    }

    this.y = arribaImagen + altoFila2 + 14;
    this.tablasEnPagina++;
  }

  private dibujarPies(): void {
    const doc = this.doc;
    const rango = doc.bufferedPageRange();
    const yPie = ALTO_PAGINA - 15 - 8;

    for (let i = 0; i < rango.count; i++) {
      doc.switchToPage(rango.start + i);
      doc.font(FUENTE).fontSize(8).fillColor(COLOR_GRIS)
        .text(`Página ${i + 1} de ${rango.count}`, ANCHO_PAGINA - 20 - 150, yPie, { width: 150, align: 'right', lineBreak: false });
    }
  }
}

// ---- Utilidades ----

function descripcionResumen(s: Registro): string {
  return s.detalleTecnico ? `${s.descripcion} — ${s.detalleTecnico}` : s.descripcion;
}

// Separa la parte legible de la técnica (p. ej. "TimeoutError: locator.click: ...").
export function separarDescripcion(descripcion: string | null | undefined): [string, string | null] {
  if (!descripcion) return ['', null];
  const limpio = descripcion.trim();
  const m = INICIO_EXCEPCION.exec(limpio);
  if (m && m.index > 0) {
    const humano = limpio.substring(0, m.index).replace(/[\s:—-]+$/, '');
    return [humano, limpio.substring(m.index).trim()];
  }
  return [limpio, null];
}

export function recortarTexto(texto: string, max: number): string {
  return texto.length > max ? `${texto.substring(0, max)}… (truncado)` : texto;
}

export function truncar(s: string | null, max: number): string {
  if (!s) return '';
  const limpio = s.replace(/\n/g, ' ').trim();
  return limpio.length > max ? `${limpio.substring(0, max - 1)}…` : limpio;
}

export function recortarUrl(url: string, maxCaracteres: number): string {
  return url.length > maxCaracteres ? `${url.substring(0, Math.max(0, maxCaracteres - 1))}…` : url;
}

export function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const dos = (n: number): string => String(n).padStart(2, '0');
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatoFecha(d: Date): string {
  return `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()}`;
}

export function formatoHora(d: Date): string {
  return `${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

export function formatoFechaHora(d: Date): string {
  return `${formatoFecha(d)} ${formatoHora(d)}`;
}

// "22 oct 2026 14:05:09"
export function formatoFechaLarga(d: Date): string {
  return `${dos(d.getDate())} ${MESES[d.getMonth()]} ${d.getFullYear()} ${formatoHora(d)}`;
}

export function formatoDuracion(millis: number): string {
  const total = Math.floor(millis / 1000);
  return `${dos(Math.floor(total / 3600))}:${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`;
}
