import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import type { Browser, Page } from 'playwright';
import { BasePage } from '../pages/BasePage';
import { ComunPage } from '../pages/comunes/ComunPage';
import type { PdfReportManager } from '../evidencia/pdfReportManager';
import { abrirNavegador } from '../utilidades/navegador';

class PaginaDePrueba extends BasePage {
  constructor(page: Page, pdfReport: PdfReportManager) {
    super(page, pdfReport);
  }
}

let navegador: Browser;
let page: Page;
let estados: string[];
let paginaDePrueba: PaginaDePrueba;

const evidenciaFalsa = {
  capturar: async () => null,
  addWebReportImage: async (_paso: string, _descripcion: string, estado: string) => {
    estados.push(estado);
  },
} as unknown as PdfReportManager;

before(async () => {
  navegador = await abrirNavegador(true);
  page = await navegador.newPage({ acceptDownloads: true });
});

beforeEach(() => {
  estados = [];
  paginaDePrueba = new PaginaDePrueba(page, evidenciaFalsa);
});

after(async () => {
  await navegador.close();
});

test('un clic exitoso registra un solo paso PASSED', async () => {
  await page.setContent('<button>Generar</button>');
  await paginaDePrueba.click(page.getByRole('button'), 'Generar', 'Click en Generar');
  assert.deepEqual(estados, ['PASSED']);
});

test('un clic que falla no registra PASSED', async () => {
  await page.setContent('<button>Generar</button><div style="position:fixed;inset:0"></div>');
  await assert.rejects(paginaDePrueba.click(page.getByRole('button'), 'Generar', 'Click en Generar'));
  assert.deepEqual(estados, ['ERROR']);
});

test('una fecha mal escrita falla y no vacía el campo', async () => {
  await page.setContent('<input type="date" value="2026-01-15">');
  const campo = page.locator('input');
  await assert.rejects(paginaDePrueba.sendKeysFechaNativa(campo, '15/01/2026', 'Fecha', 'Ingresa fecha'), /dd-MM-yyyy/);
  assert.equal(await campo.inputValue(), '2026-01-15');
  assert.deepEqual(estados, ['ERROR']);
});

test('una fecha correcta se ingresa', async () => {
  await page.setContent('<input type="date">');
  await paginaDePrueba.sendKeysFechaNativa(page.locator('input'), '03-02-2026', 'Fecha', 'Ingresa fecha');
  assert.equal(await page.locator('input').inputValue(), '2026-02-03');
});

test('descargar guarda el archivo y devuelve su ruta', async () => {
  await page.setContent('<a download="informe.txt" href="data:text/plain,contenido">Descargar</a>');
  const ruta = await paginaDePrueba.descargar(page.getByRole('link'), 'Descargar', 'Descarga el informe');
  assert.match(ruta, /informe\.txt$/);
  assert.equal(fs.readFileSync(ruta, 'utf-8'), 'contenido');
  assert.deepEqual(estados, ['PASSED']);
  fs.rmSync(ruta);
});

test('los pasos comunes usan el elemento visible cuando hay otro oculto con el mismo texto', async () => {
  await page.setContent('<div hidden><button>Continuar</button><label>Nombre <input name="nombre"></label><p>Guardado</p></div>'
    + '<button onclick="this.textContent=\'Listo\'">Continuar</button><label>Nombre <input id="visible"></label><p>Guardado</p>');
  const comun = new ComunPage(page, evidenciaFalsa);
  await comun.escribir('Ana', 'Nombre');
  await comun.hacerClic('Continuar');
  await comun.verTexto('Guardado');
  assert.equal(await page.locator('#visible').inputValue(), 'Ana');
  assert.equal(await page.getByRole('button').first().textContent(), 'Listo');
  await assert.rejects(comun.noVerTexto('Guardado'));
});
