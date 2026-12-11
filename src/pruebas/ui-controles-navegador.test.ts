import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { type Browser, chromium, type Page } from 'playwright';
import { aplicarGesto, dialogoPendiente, soltarControl, vigilarDialogos } from '../ui/servidor/enVivo';
import { PAGINA_DE_CONTROLES } from './paginaDeControles';

let navegador: Browser;
let pagina: Page;
const VISTA = { width: 900, height: 900 };

async function punto(selector: string, dentro = 0.5): Promise<{ x: number; y: number }> {
  const caja = (await pagina.locator(selector).first().boundingBox())!;
  return { x: (caja.x + caja.width * dentro) / VISTA.width, y: (caja.y + caja.height / 2) / VISTA.height };
}
const texto = (selector: string): Promise<string> => pagina.locator(selector).innerText();
const valor = (selector: string): Promise<string> => pagina.locator(selector).first().inputValue();

before(async () => {
  navegador = await chromium.launch({ channel: 'chrome' });
  const contexto = await navegador.newContext({ viewport: VISTA });
  vigilarDialogos(contexto);
  pagina = await contexto.newPage();
});
beforeEach(async () => {
  await pagina.goto('about:blank');
  await pagina.setContent(PAGINA_DE_CONTROLES);
});
after(async () => navegador.close());

test('al tocar una lista entrega sus opciones y elige la que pidas', async () => {
  const control = await aplicarGesto(pagina, { tipo: 'clic', ...await punto('.combo') });
  assert.equal(control?.tipo, 'lista');
  assert.deepEqual(control?.tipo === 'lista' && control.opciones.map((opcion) => opcion.texto), ['---', 'Enero', 'Febrero']);

  await aplicarGesto(pagina, { tipo: 'elegir', indices: [2] });

  assert.equal(await valor('.combo'), 'Febrero');
});

test('la lista dentro de un iframe también se puede elegir', async () => {
  const marco = (await pagina.locator('#marco').boundingBox())!;
  const dentro = (await pagina.frameLocator('#marco').locator('#dentro').boundingBox())!;
  assert.ok(dentro.y >= marco.y);

  const control = await aplicarGesto(pagina, { tipo: 'clic', x: (dentro.x + dentro.width / 2) / VISTA.width, y: (dentro.y + dentro.height / 2) / VISTA.height });
  await aplicarGesto(pagina, { tipo: 'elegir', indices: [1] });

  assert.equal(control?.tipo, 'lista');
  assert.equal(await pagina.frameLocator('#marco').locator('#dentro').inputValue(), 'dos');
});

test('la fecha, las sugerencias y los archivos se completan desde Runly', async () => {
  const fecha = await aplicarGesto(pagina, { tipo: 'clic', ...await punto('#fecha') });
  assert.equal(fecha?.tipo === 'valor' && fecha.entrada, 'date');
  await aplicarGesto(pagina, { tipo: 'valor', valor: '2026-03-15' });
  assert.equal(await valor('#fecha'), '2026-03-15');

  const sugerencias = await aplicarGesto(pagina, { tipo: 'clic', ...await punto('#sug') });
  assert.equal(sugerencias?.tipo, 'lista');
  await aplicarGesto(pagina, { tipo: 'elegir', indices: [1] });
  assert.equal(await valor('#sug'), 'Beta');

  for (const [boton, entrada] of [['#adjunto', 'adjunto'], ['#buscar', 'otro']]) {
    const archivo = await aplicarGesto(pagina, { tipo: 'clic', ...await punto(boton) });
    assert.equal(archivo?.tipo, 'archivo');
    await aplicarGesto(pagina, { tipo: 'archivo', nombre: 'adjunto.txt', contenido: Buffer.from('hola') });
    assert.equal(await pagina.evaluate((id) => (document.getElementById(id) as HTMLInputElement).files?.[0]?.name, entrada), 'adjunto.txt');
  }
});

test('la ventana de confirmación se ve y se responde', async () => {
  const control = await aplicarGesto(pagina, { tipo: 'clic', ...await punto('#borrar') });
  assert.equal(control?.tipo === 'dialogo' && control.mensaje, '¿Borrar?');

  await aplicarGesto(pagina, { tipo: 'dialogo', aceptar: true });

  assert.equal(await texto('#salida'), 'borrado');
  assert.equal(await dialogoPendiente(pagina), null);
});

test('pasar el mouse, doble clic, clic derecho, arrastrar y los atajos funcionan', async () => {
  await aplicarGesto(pagina, { tipo: 'mover', ...await punto('#zona > span') });
  await pagina.locator('#submenu').waitFor({ state: 'visible', timeout: 3000 });

  const doble = await punto('#doble');
  await aplicarGesto(pagina, { tipo: 'clic', ...doble });
  await aplicarGesto(pagina, { tipo: 'clic', ...doble, veces: 2 });
  assert.equal(await texto('#salida'), 'doble');

  await aplicarGesto(pagina, { tipo: 'clic', ...await punto('#derecho'), boton: 'right' });
  assert.equal(await texto('#salida'), 'derecho');

  const desde = await punto('#barra', 0.02);
  const hasta = await punto('#barra', 0.98);
  await aplicarGesto(pagina, { tipo: 'arrastrar', ...desde, x2: hasta.x, y2: hasta.y });
  assert.ok(Number(await valor('#barra')) > 90);

  await aplicarGesto(pagina, { tipo: 'clic', ...await punto('#teclas') });
  await aplicarGesto(pagina, { tipo: 'texto', texto: 'abc' });
  assert.equal(await texto('#salida'), 'c');
  await aplicarGesto(pagina, { tipo: 'tecla', tecla: 'Control+a' });
  await aplicarGesto(pagina, { tipo: 'texto', texto: 'z' });
  assert.equal(await valor('#teclas'), 'z');
});

test('la página toma la forma de la ventana mientras la usas y recupera la suya al cerrar', async () => {
  await aplicarGesto(pagina, { tipo: 'tamano', ancho: 1500, alto: 700 });
  assert.deepEqual(pagina.viewportSize(), { width: 1500, height: 700 });
  await aplicarGesto(pagina, { tipo: 'tamano', ancho: 550, alto: 300 });
  assert.deepEqual(pagina.viewportSize(), { width: 1100, height: 600 });

  await soltarControl();

  assert.deepEqual(pagina.viewportSize(), VISTA);
});
