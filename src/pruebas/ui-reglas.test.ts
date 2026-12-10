import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { guardarReglas, incumplimientos, instruccionDeReglas, leerReglas } from '../ui/servidor/reglas';

const nueva = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reglas-'));

test('las reglas de la base vienen activas y las propias se guardan en el proyecto', () => {
  const raiz = nueva();
  assert.deepEqual(leerReglas(raiz), { apagadas: [], propias: [] });

  guardarReglas({ apagadas: ['nombres', 'inventada'], propias: ['  Usar data-testid\nsiempre ', '', 'x'.repeat(500)] }, raiz);

  const { apagadas, propias } = leerReglas(raiz);
  assert.deepEqual(apagadas, ['nombres']);
  assert.deepEqual(propias, ['Usar data-testid siempre', 'x'.repeat(200)]);
  const [texto] = instruccionDeReglas(raiz);
  assert.match(texto, /No usar XPath/);
  assert.match(texto, /Usar data-testid siempre/);
  assert.doesNotMatch(texto, /variables de una letra/);
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('revisa XPath y esperas fijas solo en las líneas nuevas', () => {
  const raiz = nueva();
  const antes = "await page.waitForTimeout(1000);\n";
  const texto = `${antes}await page.locator('//div[@id="a"]').click();\nawait page.goto('https://ejemplo.test');\nawait new Promise((listo) => setTimeout(listo, 500));\n`;
  const archivos = [{ ruta: 'pages/Nueva.ts', texto, antes }, { ruta: 'datos/nota.md', texto: "xpath=//a", antes: '' }];

  assert.deepEqual(incumplimientos(archivos, raiz), [
    'pages/Nueva.ts línea 2: usa XPath',
    'pages/Nueva.ts línea 4: usa una espera fija',
  ]);

  guardarReglas({ apagadas: ['sin-xpath', 'sin-esperas'], propias: [] }, raiz);
  assert.deepEqual(incumplimientos(archivos, raiz), []);
  fs.rmSync(raiz, { recursive: true, force: true });
});
