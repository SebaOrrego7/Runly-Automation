import type { Page, TestInfo } from '@playwright/test';
import { test as base } from 'playwright-bdd';
import { get } from '../config/config';
import { directorioEvidencia, guardarEvidencia } from '../evidencia/evidenciaEscenario';
import { PdfReportManager } from '../evidencia/pdfReportManager';
import { nombreDelEscenario, rutaDelFeature } from '../evidencia/rutaFeature';
import { explicarFalloDeCarga } from '../utilidades/conexion';
import { EN_VIVO, guardarCuadro, nombreDelCanal, transmitir } from '../utilidades/navegador';

const TAGS_QUE_SE_OMITEN = ['@NoAutomatizable', '@DefectoConocido'];

interface FixturesDelMotor {
  omitirEscenario: void;
  pdfReport: PdfReportManager;
}

async function abrirSistema(page: Page, pdfReport: PdfReportManager, url: string): Promise<void> {
  try {
    await page.goto(url);
  } catch (error) {
    const mensaje = `${explicarFalloDeCarga(String(error))} URL: ${url}`;
    await pdfReport.addWebReportImage('Abrir el sistema', mensaje, 'ERROR', true);
    throw new Error(mensaje, { cause: error });
  }
}

async function cerrarEvidencia(pdfReport: PdfReportManager, testInfo: TestInfo, rutaFeature: string,
                               navegador: string): Promise<void> {
  const fallo = testInfo.status !== testInfo.expectedStatus;
  if (fallo && !pdfReport.registroAlgunaFalla()) {
    await pdfReport.addWebReportImage('Falla del escenario',
      'El escenario terminó con error después de la última acción registrada. '
      + 'El detalle técnico está en el reporte de Playwright o Allure.',
      'ERROR', true);
  }
  const escenario = await pdfReport.closeReport();
  guardarEvidencia(directorioEvidencia(testInfo.testId, testInfo.retry), escenario, { rutaFeature, navegador });
}

export const test = base.extend<FixturesDelMotor>({
  omitirEscenario: [async ({}, use, testInfo) => {
    testInfo.skip(testInfo.tags.some((tag) => TAGS_QUE_SE_OMITEN.includes(tag)), 'Escenario marcado para no ejecutarse');
    await use();
  }, { auto: true }],

  pdfReport: [async ({ omitirEscenario, page, browser }, use, testInfo) => {
    void omitirEscenario;
    const navegador = `${nombreDelCanal() === 'chromium' ? 'Chromium' : 'Chrome'} ${browser.version()}`;
    const rutaFeature = rutaDelFeature(testInfo.file);
    const pdfReport = new PdfReportManager(page, navegador, rutaFeature, nombreDelEscenario(testInfo));
    const detenerTransmision = process.env[EN_VIVO] ? await transmitir(page, guardarCuadro) : null;
    try {
      await abrirSistema(page, pdfReport, get('app.url'));
      await use(pdfReport);
    } finally {
      await detenerTransmision?.();
      await cerrarEvidencia(pdfReport, testInfo, rutaFeature, navegador);
    }
  }, { auto: true }],
});
