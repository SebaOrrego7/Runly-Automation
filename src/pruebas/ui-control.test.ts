import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Browser, chromium, type Page } from 'playwright';
import { aplicarGesto } from '../ui/servidor/enVivo';

let navegador: Browser;
let pagina: Page;

before(async () => {
  navegador = await chromium.launch({ channel: 'chrome' });
  pagina = await navegador.newPage({ viewport: { width: 800, height: 600 } });
  await pagina.setContent(`<body style="margin:0;height:2000px">
    <form onsubmit="document.title='enviado:'+q.value;return false"><input id="q" style="position:absolute;left:0;top:0;width:400px;height:60px"></form></body>`);
});

after(async () => navegador.close());

test('un clic en la imagen cae en el mismo punto de la página y se puede escribir y enviar', async () => {
  await aplicarGesto(pagina, { tipo: 'clic', x: 0.25, y: 0.05 });
  await aplicarGesto(pagina, { tipo: 'texto', texto: 'canción ñ' });
  await aplicarGesto(pagina, { tipo: 'tecla', tecla: 'Enter' });

  assert.equal(await pagina.title(), 'enviado:canción ñ');
});

test('la rueda desplaza la página', async () => {
  await aplicarGesto(pagina, { tipo: 'rueda', x: 0.5, y: 0.5, dy: 500 });
  await pagina.waitForFunction(() => window.scrollY > 0);
});

test('solo acepta teclas conocidas y direcciones web', async () => {
  await assert.rejects(aplicarGesto(pagina, { tipo: 'tecla', tecla: 'Control+Shift+I' }), /tecla/);
  await assert.rejects(aplicarGesto(pagina, { tipo: 'ir', url: 'file:///C:/secreto.txt' }), /http/);
  await assert.rejects(aplicarGesto(pagina, { tipo: 'clic', x: 5, y: 0 }), /fuera/);
});
