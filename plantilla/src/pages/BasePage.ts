import * as path from 'node:path';
import type { Locator, Page } from 'playwright';
import type { PdfReportManager } from '../evidencia/pdfReportManager';
import { validar, type MensajeValidacion } from './verificaciones';

export const TIMEOUT = 20_000;
const TIMEOUT_PAGINA_LISTA = 10_000;
const TIMEOUT_DESCARGA = 60_000;

export abstract class BasePage {
  protected constructor(protected readonly page: Page, protected readonly pdfReport: PdfReportManager) {
  }

  protected async validarVisible(mensaje: MensajeValidacion, ...elementos: Locator[]): Promise<void> {
    await validar(this.pdfReport, mensaje, await this.estanVisibles(...elementos));
  }

  protected async estanVisibles(...elementos: Locator[]): Promise<boolean> {
    try {
      for (const elemento of elementos) {
        await this.esperarPantallaLista(elemento);
      }
      return true;
    } catch {
      return false;
    }
  }

  // Espera que el elemento sea clickeable, registra la evidencia y hace clic.
  async click(element: Locator, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoClickeable(element);
      await this.actuarConEvidencia(element, paso, descripcion, () => element.click({ timeout: TIMEOUT }));
    });
  }

  async descargar(element: Locator, paso: string, descripcion: string): Promise<string> {
    let ruta = '';
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoClickeable(element);
      await this.actuarConEvidencia(element, paso, descripcion, async () => {
        const [descarga] = await Promise.all([
          this.page.waitForEvent('download', { timeout: TIMEOUT_DESCARGA }),
          element.click({ timeout: TIMEOUT }),
        ]);
        ruta = path.resolve('target', 'descargas', `${Date.now()}-${path.basename(descarga.suggestedFilename())}`);
        await descarga.saveAs(ruta);
      });
    });
    return ruta;
  }

  // Click por JavaScript: para elementos que un overlay tapa o que no responden al clic normal.
  async clickJS(element: Locator, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoVisible(element);
      await this.actuarConEvidencia(element, paso, descripcion, () => this.clickPorJS(element));
    });
  }

  // Selecciona un radio button con clic por JavaScript.
  async clickRadioButton(element: Locator, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoVisible(element);
      await this.actuarConEvidencia(element, paso, descripcion, () => this.clickPorJS(element));
    });
  }

  // Marca el checkbox solo si no estaba marcado (no lo desmarca).
  async clickCheckBox(element: Locator, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoVisible(element);
      if (await element.isChecked()) {
        await this.registrarEvidencia(element, paso, 'CheckBox ya seleccionado');
      } else {
        await this.clickPorJS(element);
        await this.registrarEvidencia(element, paso, descripcion);
      }
    });
  }

  // Borra el contenido actual del campo y escribe el valor.
  async sendKeys(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoVisible(element);
      await element.fill(parametro, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Sube un archivo: recibe la ruta completa y la asigna a un input type="file".
  async sendKeysArchivo(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await element.setInputFiles(parametro, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Escribe sin borrar el contenido actual del campo (agrega texto al final).
  async sendKeysSinLimpiar(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoVisible(element);
      await element.pressSequentially(parametro, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Para input type="date": recibe dd-MM-yyyy y asigna el valor ISO que el navegador espera.
  async sendKeysFechaNativa(element: Locator, fechaDdMmAaaa: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      const partes = /^(\d{2})-(\d{2})-(\d{4})$/.exec(fechaDdMmAaaa);
      if (!partes) throw new Error(`La fecha "${fechaDdMmAaaa}" no tiene el formato dd-MM-yyyy`);
      const valorIso = `${partes[3]}-${partes[2]}-${partes[1]}`;
      await this.esperarElementoVisible(element);
      await element.fill(valorIso, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Elige una opción de un <select> por su texto visible (espera a que la opción exista).
  async selectText(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoClickeable(element);
      await this.esperarOpcionDisponible(element, parametro);
      await element.selectOption({ label: parametro }, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Elige una opción de un <select> por su atributo value.
  async selectValue(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoClickeable(element);
      await element.selectOption({ value: parametro }, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Elige una opción de un <select> por su posición.
  async selectIndex(element: Locator, parametro: number, paso: string, descripcion: string): Promise<void> {
    await this.conEvidencia(paso, async () => {
      await this.esperarElementoClickeable(element);
      await element.selectOption({ index: parametro }, { timeout: TIMEOUT });
      await this.registrarEvidencia(element, paso, descripcion);
    });
  }

  // Devuelve el texto visible del elemento.
  async getTexto(element: Locator): Promise<string> {
    await this.esperarElementoVisible(element);
    return element.innerText();
  }

  // Espera a que el spinner global (ngx-spinner) aparezca y desaparezca; para apps Angular.
  async esperarProcesamiento(timeoutSegundos: number): Promise<void> {
    const spinner = this.page.locator('ngx-spinner > div');
    await spinner.first().waitFor({ state: 'attached', timeout: timeoutSegundos * 1000 });
    await spinner.first().waitFor({ state: 'detached', timeout: timeoutSegundos * 1000 });
  }

  // Espera a que el <select> tenga una opción con ese texto.
  async esperarOpcionDisponible(select: Locator, texto: string): Promise<void> {
    await this.esperarHasta(async () => {
      const opciones = await select.locator('option').allInnerTexts();
      return opciones.some((opcion) => opcion.trim() === texto);
    }, TIMEOUT, `la opción "${texto}"`);
  }

  // Espera a que el elemento deje de moverse (animaciones, modales que se deslizan).
  async esperarPosicionEstable(element: Locator): Promise<void> {
    let ultima = '';
    await this.esperarHasta(async () => {
      const actual = JSON.stringify(await element.boundingBox());
      const estable = actual === ultima;
      ultima = actual;
      return estable;
    }, TIMEOUT, 'una posición estable');
  }

  // Devuelve el texto cuando deja de cambiar (contadores, totales que se recalculan).
  async getTextoEstable(element: Locator): Promise<string> {
    await this.esperarElementoVisible(element);
    let ultima: string | null = null;
    await this.esperarHasta(async () => {
      const actual = await element.innerText();
      const estable = actual === ultima;
      ultima = actual;
      return estable;
    }, TIMEOUT, 'un texto estable');
    return element.innerText();
  }

  // Para verificaciones: true si el elemento está habilitado (no disabled).
  async estaHabilitado(element: Locator): Promise<boolean> {
    await this.esperarElementoVisible(element);
    return element.isEnabled();
  }

  // Para elementos opcionales (avisos, modales): devuelve false sin fallar si no aparecen.
  async estaVisibleCorto(element: Locator, timeoutSegundos: number): Promise<boolean> {
    try {
      await element.waitFor({ state: 'visible', timeout: timeoutSegundos * 1000 });
      return true;
    } catch {
      return false;
    }
  }

  // Espera que el elemento sea visible, lo lleva a la vista y espera que nada lo tape.
  async esperarElementoVisible(element: Locator): Promise<void> {
    await this.esperar(element, 'visible');
    await element.scrollIntoViewIfNeeded({ timeout: TIMEOUT });
    await this.esperarPaginaLista(element);
  }

  // Igual que esperarElementoVisible, y además espera que esté habilitado.
  async esperarElementoClickeable(element: Locator): Promise<void> {
    await this.esperar(element, 'visible');
    await this.esperarHasta(() => element.isEnabled(), TIMEOUT, element.toString());
    await element.scrollIntoViewIfNeeded({ timeout: TIMEOUT });
    await this.esperarPaginaLista(element);
  }

  // Confirma que una pantalla cargó: su elemento clave es visible y nada lo tapa.
  async esperarPantallaLista(element: Locator): Promise<void> {
    await this.esperar(element, 'visible');
    await this.esperarPaginaLista(element);
  }

  // Espera a que exista en el HTML un elemento por xpath, aunque no sea visible.
  async esperarElementoLocalizado(xpath: string, timeoutSegundos: number = TIMEOUT / 1000): Promise<void> {
    await this.esperar(this.page.locator(`xpath=${xpath}`), 'attached', timeoutSegundos * 1000);
  }

  // Espera el estado del primer elemento; si vence, lanza un error con el locator.
  private async esperar(element: Locator, estado: 'visible' | 'attached', timeout: number = TIMEOUT): Promise<void> {
    try {
      await element.first().waitFor({ state: estado, timeout });
    } catch (e) {
      throw new Error(`No se encuentra el elemento después de ${timeout / 1000} segundos. Elemento: ${element}`,
        { cause: e });
    }
  }

  // Reintenta una condición hasta que se cumple o vence el tiempo.
  private async esperarHasta(condicion: () => Promise<boolean>, timeout: number, descripcion: string): Promise<void> {
    const limite = Date.now() + timeout;
    while (Date.now() < limite) {
      try {
        if (await condicion()) return;
      } catch {
        // el elemento puede estar recargándose: se reintenta
      }
      await this.page.waitForTimeout(100);
    }
    throw new Error(`Tiempo agotado esperando ${descripcion}`);
  }

  // Espera a que la página termine de cargar y que el elemento sea el que recibe el clic (nada lo tapa).
  private async esperarPaginaLista(element: Locator): Promise<void> {
    try {
      await this.esperarHasta(() => element.first().evaluate((el) => {
        if (document.readyState !== 'complete') return false;
        const r = el.getBoundingClientRect();
        const izq = Math.max(r.left, 0), der = Math.min(r.right, window.innerWidth);
        const arr = Math.max(r.top, 0), aba = Math.min(r.bottom, window.innerHeight);
        if (der <= izq || aba <= arr) return false;
        const top = document.elementFromPoint((izq + der) / 2, (arr + aba) / 2);
        return top !== null && (el === top || el.contains(top) || top.contains(el));
      }), TIMEOUT_PAGINA_LISTA, 'que la página esté lista');
    } catch {
      // no es motivo de falla: la acción siguiente tiene sus propias esperas
    }
  }

  // Ejecuta la acción; si falla, registra un paso ERROR con captura y relanza el error.
  private async conEvidencia(paso: string, accion: () => Promise<void>): Promise<void> {
    try {
      await accion();
    } catch (e) {
      await this.pdfReport.addWebReportImage(paso, `Error, no se pudo interactuar con el elemento ${e}`, 'ERROR', true);
      throw e;
    }
  }

  private async actuarConEvidencia(element: Locator, paso: string, descripcion: string,
                                   accion: () => Promise<void>): Promise<void> {
    const estilo = await this.marcarObjeto(element);
    const captura = await this.pdfReport.capturar();
    await this.desmarcarObjeto(element, estilo);
    await accion();
    await this.pdfReport.addWebReportImage(paso, descripcion, 'PASSED', false, captura);
  }

  // Resalta el elemento, registra el paso PASSED con captura y quita el resaltado.
  private async registrarEvidencia(element: Locator, paso: string, descripcion: string): Promise<void> {
    const estilo = await this.marcarObjeto(element);
    await this.pdfReport.addWebReportImage(paso, descripcion, 'PASSED', true);
    await this.desmarcarObjeto(element, estilo);
  }

  // Ejecuta el clic directamente en el DOM, sin pasar por el ratón.
  private async clickPorJS(element: Locator): Promise<void> {
    await element.evaluate((el) => (el as HTMLElement).click());
  }

  // Le pone un borde verde al elemento y devuelve su estilo original.
  private async marcarObjeto(element: Locator): Promise<string | null> {
    const estiloOriginal = await element.evaluate((el, marca) => {
      const original = el.getAttribute('style');
      (el as HTMLElement).blur();
      el.setAttribute('style', (original ? `${original};` : '') + marca);
      return original;
    }, 'border: 5px solid LimeGreen !important; outline: 5px solid LimeGreen !important;');
    // Deja que el navegador pinte el marco antes de la captura.
    await this.page.evaluate(() => new Promise((resolver) => requestAnimationFrame(() => resolver(null))));
    return estiloOriginal;
  }

  // Quita el borde verde y restaura el estilo original del elemento.
  private async desmarcarObjeto(element: Locator, estiloOriginal: string | null): Promise<void> {
    await element.evaluate((el, original) => {
      if (original === null) el.removeAttribute('style');
      else el.setAttribute('style', original);
    }, estiloOriginal);
  }
}
