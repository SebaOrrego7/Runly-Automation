import type { Locator, Page } from 'playwright';
import type { PdfReportManager } from '../../evidencia/pdfReportManager';
import { BasePage } from '../BasePage';
import { validar } from '../verificaciones';

export class ComunPage extends BasePage {
  constructor(page: Page, pdfReport: PdfReportManager) {
    super(page, pdfReport);
  }

  async irA(direccion: string): Promise<void> {
    const base = this.page.url();
    await this.page.goto(new URL(direccion, base).href);
    await this.pdfReport.addWebReportImage('Abrir la página', `Se abrió ${direccion}.`, 'PASSED', true);
  }

  async escribir(valor: string, campo: string, visible: string = valor): Promise<void> {
    await this.sendKeys(this.campo(campo), valor, `Escribir en ${campo}`, `Se escribió ${visible} en ${campo}.`);
  }

  async hacerClic(nombre: string): Promise<void> {
    const elemento = this.page.getByRole('button', { name: nombre })
      .or(this.page.getByRole('link', { name: nombre }))
      .or(this.page.getByText(nombre, { exact: true }));
    await this.click(this.visible(elemento), `Hacer clic en ${nombre}`, `Se hizo clic en ${nombre}.`);
  }

  async elegir(opcion: string, lista: string): Promise<void> {
    await this.selectText(this.campo(lista), opcion, `Elegir en ${lista}`, `Se eligió ${opcion} en ${lista}.`);
  }

  async verTexto(texto: string): Promise<void> {
    await this.validarVisible({ paso: `Validar ${texto}`, ok: `Se muestra "${texto}".`, falla: `No se muestra "${texto}".` },
      this.visible(this.page.getByText(texto)));
  }

  async noVerTexto(texto: string): Promise<void> {
    const visible = await this.estaVisibleCorto(this.visible(this.page.getByText(texto)), 3);
    await validar(this.pdfReport, { paso: `Validar que no está ${texto}`, ok: `No se muestra "${texto}".`, falla: `Se muestra "${texto}".` }, !visible);
  }

  private campo(nombre: string): Locator {
    return this.visible(this.page.getByLabel(nombre).or(this.page.getByPlaceholder(nombre)).or(this.page.locator(`[name="${nombre}"]`)));
  }

  private visible(elemento: Locator): Locator {
    return elemento.filter({ visible: true }).first();
  }
}
