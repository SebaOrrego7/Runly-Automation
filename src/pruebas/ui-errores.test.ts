import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorLegible } from '../ui/servidor/rutas';

test('los errores técnicos largos llegan a la pantalla como una frase corta', () => {
  const registro = `\nCall log:\n${'  - <launching> chrome.exe --disable-background-networking\n'.repeat(80)}`;

  assert.equal(errorLegible(`browserType.launchPersistentContext: Target page, context or browser has been closed${registro}`), 'No pude abrir el navegador. Cierra la ventana de navegador que haya quedado abierta e intenta de nuevo.');
  assert.equal(errorLegible(`browserType.launchPersistentContext: Executable doesn't exist at C:/x/chrome.exe${registro}`), 'Falta instalar el navegador. Ejecuta "npx playwright install chromium" e intenta de nuevo.');
  assert.equal(errorLegible(`page.goto: net::ERR_NAME_NOT_RESOLVED at https://ejemplo.test${registro}`), 'El sistema no responde: revisa la VPN o la dirección.');
  assert.equal(errorLegible(`Algo se rompió\n    at hacer (a.js:1:1)`), 'Algo se rompió');
  assert.equal(errorLegible('x'.repeat(900)).length, 200);
});
