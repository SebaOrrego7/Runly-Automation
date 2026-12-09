import {
  ANCHO, aprobado, COLOR_ENLACE, COLOR_ESCENARIO_BG, COLOR_BORDE_SUAVE, COLOR_FAILED, COLOR_FRANJA, COLOR_PASSED,
  FUENTE_NEGRITA, formatoDuracion, formatoFechaLarga, LIMITE_INFERIOR, MARGEN, PdfBase, truncar, type Registro,
} from './pdfBase';

export interface ResultadoEscenario {
  nombre: string;
  inicio: Date;
  fin: Date;
  pasos: Registro[];
}

const ALTO_FILA_ESCENARIO = 24;
const ALTO_BANDA_ESCENARIO = 30;

const escenarioAprobado = (escenario: ResultadoEscenario): boolean => escenario.pasos.every((s) => aprobado(s.estado));

export class PdfFeatureReport extends PdfBase {
  constructor(
    private readonly nombreFeature: string,
    private readonly navegador: string,
    private readonly escenarios: ResultadoEscenario[],
  ) {
    super();
  }

  async guardar(ruta: string): Promise<void> {
    await this.generar(ruta, () => {
      this.dibujarPortada([
        ['calendario.png', 'Fecha de Ejecución', formatoFechaLarga(this.escenarios[0].inicio)],
        ['web.png', 'Navegador:', this.navegador],
        ['play.png', 'Feature:', this.nombreFeature],
        ['escenario.png', 'Escenarios:', String(this.escenarios.length)],
      ], this.escenarios.every(escenarioAprobado));
      this.nuevaPagina();
      this.dibujarResumen();
      this.escenarios.forEach((escenario, i) => this.dibujarEscenario(escenario, i));
    });
  }

  private dibujarResumen(): void {
    const total = this.escenarios.length;
    const exitosos = this.escenarios.filter(escenarioAprobado).length;
    const inicio = this.escenarios[0].inicio.getTime();
    const fin = this.escenarios[total - 1].fin.getTime();

    this.dibujarTituloResumen('Resumen del Feature', this.nombreFeature);
    this.dibujarIndicadores(['Escenarios', 'Aprobados', 'Fallidos'], total, exitosos, formatoDuracion(fin - inicio));

    const primeraFalla = this.escenarios
      .map((escenario, i) => ({ numero: i + 1, paso: escenario.pasos.find((s) => !aprobado(s.estado)) }))
      .find((candidata) => candidata.paso);
    if (primeraFalla?.paso) {
      const { numero, paso } = primeraFalla;
      this.dibujarFalla(`Falló en el escenario ${numero}, paso #${paso.index}: ${paso.paso}`,
        paso.descripcion, `e${numero}-paso-${paso.index}`);
    }

    this.encabezadoPasos();
    this.escenarios.forEach((escenario, i) => {
      this.filaEscenario(escenario, i);
      escenario.pasos.forEach((s, posicion) => this.filaPaso(s, posicion, `e${i + 1}-paso-${s.index}`));
    });
  }

  private filaEscenario(escenario: ResultadoEscenario, i: number): void {
    const doc = this.doc;
    if (this.y + ALTO_FILA_ESCENARIO + 26 > LIMITE_INFERIOR) {
      this.nuevaPagina();
      this.encabezadoPasos();
    }
    const ok = escenarioAprobado(escenario);
    const anchoEstado = 190;
    this.celda(MARGEN, this.y, ANCHO, ALTO_FILA_ESCENARIO, COLOR_ESCENARIO_BG, COLOR_BORDE_SUAVE);
    doc.font(FUENTE_NEGRITA).fontSize(10).fillColor(COLOR_ENLACE)
      .text(`Escenario ${i + 1}: ${truncar(escenario.nombre, 62)}`, MARGEN + 8, this.y + 7,
        { width: ANCHO - anchoEstado - 16, lineBreak: false, goTo: `escenario-${i + 1}` });
    const detalle = `${ok ? 'APROBADO' : 'FALLIDO'}  ·  ${escenario.pasos.length} pasos  ·  ${formatoDuracion(escenario.fin.getTime() - escenario.inicio.getTime())}`;
    doc.font(FUENTE_NEGRITA).fontSize(9).fillColor(ok ? COLOR_PASSED : COLOR_FAILED)
      .text(detalle, MARGEN + ANCHO - anchoEstado - 8, this.y + 8, { width: anchoEstado, align: 'right', lineBreak: false });
    this.y += ALTO_FILA_ESCENARIO;
  }

  private dibujarEscenario(escenario: ResultadoEscenario, i: number): void {
    const doc = this.doc;
    this.nuevaPagina();
    doc.addNamedDestination(`escenario-${i + 1}`, 'XYZ', MARGEN, this.y - 8, null);

    const ok = escenarioAprobado(escenario);
    doc.save().roundedRect(MARGEN, this.y, ANCHO, ALTO_BANDA_ESCENARIO, 4).fill(COLOR_FRANJA).restore();
    doc.font(FUENTE_NEGRITA).fontSize(12).fillColor('#FFFFFF')
      .text(`Escenario ${i + 1} de ${this.escenarios.length}: ${truncar(escenario.nombre, 55)}`, MARGEN + 12, this.y + 9,
        { width: ANCHO - 120, lineBreak: false });
    const anchoSello = 76;
    doc.save().roundedRect(MARGEN + ANCHO - anchoSello - 8, this.y + 6, anchoSello, ALTO_BANDA_ESCENARIO - 12, 9)
      .fill(ok ? COLOR_PASSED : COLOR_FAILED).restore();
    doc.font(FUENTE_NEGRITA).fontSize(9).fillColor('#FFFFFF')
      .text(ok ? 'APROBADO' : 'FALLIDO', MARGEN + ANCHO - anchoSello - 8, this.y + 10,
        { width: anchoSello, align: 'center', lineBreak: false });
    this.y += ALTO_BANDA_ESCENARIO + 14;

    escenario.pasos.forEach((s) => this.tablaEvidencia(s, `e${i + 1}-paso-${s.index}`));
  }
}
