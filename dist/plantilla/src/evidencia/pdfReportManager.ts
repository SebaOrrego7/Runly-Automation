import * as fs from 'node:fs';
import * as path from 'node:path';
import sharp from 'sharp';
import type { Page } from 'playwright';
import { registrarPaso, type EstadoPrueba } from './allureEvidencia';
import { get } from '../config/config';
import {
  aprobado, CALIDAD_JPEG, COLOR_FRANJA, COLOR_FRANJA_TEXTO, escapar, formatoDuracion, formatoFechaHora,
  formatoFechaLarga, MAX_DESCRIPCION, MAX_DETALLE_TECNICO, PdfBase, recortarTexto, recortarUrl,
  separarDescripcion, type Registro,
} from './pdfBase';
import type { ResultadoEscenario } from './pdfFeatureReport';

const PDF_ACTIVO = get('pdf', 'true').toLowerCase() !== 'false';
const ALLURE_ACTIVO = get('allure', 'true').toLowerCase() !== 'false';

export class PdfReportManager extends PdfBase {
  private readonly rutaArchivoPDF: string;
  private readonly nombreFeature: string;
  private readonly startTime = new Date();
  private readonly steps: Registro[] = [];
  private reportClosed = false;

  constructor(
    private readonly page: Page,
    private readonly navegador: string,
    rutaFeature: string,
    private readonly nombreEscenario: string,
  ) {
    super();
    this.nombreFeature = path.basename(rutaFeature);
    const dirFeature = path.join(process.cwd(), 'target', 'evidencias-pdf', rutaFeature);
    if (PDF_ACTIVO) fs.mkdirSync(dirFeature, { recursive: true });

    const nombreSeguro = nombreEscenario.replace(/[\\/:*?"<>|]/g, '_');
    this.rutaArchivoPDF = path.join(dirFeature, `${nombreSeguro}.pdf`);
  }

  async addWebReportImage(paso: string, descripcion: string, estadoPrueba: EstadoPrueba,
                          captureScreenshot: boolean, capturaPrevia: Buffer | null = null): Promise<void> {
    const [humanoCompleto, tecnicoCompleto] = separarDescripcion(descripcion);
    const humano = recortarTexto(humanoCompleto, MAX_DESCRIPCION);
    const tecnico = tecnicoCompleto === null ? null : recortarTexto(tecnicoCompleto, MAX_DETALLE_TECNICO);

    const captura = captureScreenshot ? await this.capturar() : capturaPrevia;

    this.steps.push({
      index: this.steps.length + 1, paso, descripcion: humano, detalleTecnico: tecnico,
      estado: estadoPrueba, captura, hora: new Date(),
    });
    await registrarPaso(paso, humano, tecnico, estadoPrueba, captura);
  }

  registroAlgunaFalla(): boolean {
    return this.steps.some((s) => !aprobado(s.estado));
  }

  // ---- Captura ----

  async capturar(): Promise<Buffer | null> {
    if (!PDF_ACTIVO && !ALLURE_ACTIVO) return null;
    try {
      return await this.capturarEvidencia();
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  private async capturarEvidencia(): Promise<Buffer> {
    const pagina = await this.page.screenshot({ type: 'png' });
    return this.agregarFranja(pagina);
  }

  // Franja superior con la URL, la fecha y hora y el navegador: la captura de Playwright solo trae la página.
  private async agregarFranja(pagina: Buffer): Promise<Buffer> {
    const { width: ancho = 0, height: alto = 0 } = await sharp(pagina).metadata();
    const tamanoLetra = Math.max(12, Math.round(ancho / 75));
    const altoFranja = tamanoLetra * 4;
    const margen = tamanoLetra;
    const fechaHora = formatoFechaHora(new Date());
    const url = recortarUrl(this.page.url(), Math.floor((ancho - 2 * margen) / (tamanoLetra * 0.55)));

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${altoFranja}">`
      + `<rect width="100%" height="100%" fill="${COLOR_FRANJA}"/>`
      + `<text x="${margen}" y="${tamanoLetra * 1.5}" font-family="Arial, sans-serif" font-size="${tamanoLetra}" fill="#FFFFFF">${escapar(url)}</text>`
      + `<text x="${margen}" y="${tamanoLetra * 3}" font-family="Arial, sans-serif" font-size="${tamanoLetra}" fill="${COLOR_FRANJA_TEXTO}">${escapar(fechaHora)}</text>`
      + `<text x="${ancho - margen}" y="${tamanoLetra * 3}" text-anchor="end" font-family="Arial, sans-serif" font-size="${tamanoLetra}" fill="${COLOR_FRANJA_TEXTO}">${escapar(this.navegador)}</text>`
      + '</svg>';

    return sharp({ create: { width: ancho, height: alto + altoFranja, channels: 3, background: '#FFFFFF' } })
      .composite([
        { input: pagina, top: altoFranja, left: 0 },
        { input: Buffer.from(svg), top: 0, left: 0 },
      ])
      .jpeg({ quality: CALIDAD_JPEG })
      .toBuffer();
  }

  // ---- PDF ----

  // Estructura: portada, resumen de ejecución, evidencias (3 por página) y número de página en el pie.
  async closeReport(): Promise<ResultadoEscenario> {
    const fin = new Date();
    const resultado = { nombre: this.nombreEscenario, inicio: this.startTime, fin, pasos: this.steps };
    if (this.reportClosed || !PDF_ACTIVO) return resultado;
    this.reportClosed = true;

    await this.generar(this.rutaArchivoPDF, () => {
      this.dibujarPortada([
        ['calendario.png', 'Fecha de Ejecución', formatoFechaLarga(this.startTime)],
        ['web.png', 'Navegador:', this.navegador],
        ['play.png', 'Feature:', this.nombreFeature],
        ['escenario.png', 'Scenario:', this.nombreEscenario],
      ], !this.registroAlgunaFalla());
      this.nuevaPagina();
      this.dibujarResumen(fin);
      this.nuevaPagina();
      this.steps.forEach((s) => this.tablaEvidencia(s, `paso-${s.index}`));
    });

    return resultado;
  }

  private dibujarResumen(fin: Date): void {
    const total = this.steps.length;
    const exitosos = this.steps.filter((s) => aprobado(s.estado)).length;

    this.dibujarTituloResumen('Resumen de Ejecución', `${this.nombreFeature}   •   ${this.nombreEscenario}`);
    this.dibujarIndicadores(['Total Pasos', 'Exitosos', 'Fallidos'], total, exitosos,
      formatoDuracion(fin.getTime() - this.startTime.getTime()));

    const primeraFalla = this.steps.find((s) => !aprobado(s.estado));
    if (primeraFalla) {
      this.dibujarFalla(`Falló en el paso #${primeraFalla.index}: ${primeraFalla.paso}`,
        primeraFalla.descripcion, `paso-${primeraFalla.index}`);
    }

    this.encabezadoPasos();
    this.steps.forEach((s, i) => this.filaPaso(s, i, `paso-${s.index}`));
  }
}
