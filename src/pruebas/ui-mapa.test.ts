import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { mapaDeLaBase } from '../ui/servidor/mapa';

test('entrega a Claude las páginas y los pasos que ya existen, sin pasarse de largo', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'mapa-'));
  const escribir = (ruta: string, texto: string): void => {
    fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
    fs.writeFileSync(path.join(raiz, ruta), texto);
  };
  assert.deepEqual(mapaDeLaBase(raiz), []);
  escribir('src/steps/comunes/comunes.steps.ts', "When('Hago clic en {string}', async () => {});\n");
  escribir('src/pages/R1/salas/SalasPage.ts', 'export class SalasPage {}\n');
  escribir('src/evidencia/motor.ts', 'export {};\n');

  const [mapa] = mapaDeLaBase(raiz);

  assert.match(mapa, /src\/pages\/R1\/salas\/SalasPage\.ts/);
  assert.match(mapa, /comunes\.steps\.ts: 'Hago clic en \{string\}'/);
  assert.doesNotMatch(mapa, /evidencia/);

  for (let i = 0; i < 400; i++) escribir(`src/pages/R2/m/Pagina${i}.ts`, 'export {};\n');
  assert.ok(mapaDeLaBase(raiz)[0].length < 4500);
  fs.rmSync(raiz, { recursive: true, force: true });
});
