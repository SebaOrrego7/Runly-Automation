import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { abrirNavegadorDeClaude } from '../ui/servidor/enVivo';

test('las ventanas de confirmación quedan abiertas para que Claude las acepte', async () => {
  const navegador = await abrirNavegadorDeClaude('sin-ventana');
  const claude = await chromium.connectOverCDP(navegador.endpoint);
  try {
    const pagina = claude.contexts()[0].pages()[0];
    pagina.once('dialog', (dialogo) => {
      setTimeout(() => void dialogo.accept().catch(() => undefined), 700);
    });
    assert.equal(await pagina.evaluate(() => confirm('¿Eliminar?')), true);
  } finally {
    await claude.close();
    await navegador.cerrar();
  }
});
