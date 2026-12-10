import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { reparacionPara, reparar } from '../ui/servidor/reparar';

function proyecto(instaladas: string[], conLock = false): string {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'reparar-'));
  fs.writeFileSync(path.join(raiz, 'package.json'), JSON.stringify({ devDependencies: { '@playwright/test': '1', tsx: '1' } }));
  if (conLock) fs.writeFileSync(path.join(raiz, 'package-lock.json'), '{}');
  for (const nombre of instaladas) fs.mkdirSync(path.join(raiz, 'node_modules', nombre), { recursive: true });
  return raiz;
}

test('si faltan dependencias del proyecto las instala, respetando el lock', () => {
  assert.deepEqual(reparacionPara('', proyecto([]))?.comandos, ['npm install --no-audit --no-fund']);
  assert.deepEqual(reparacionPara('', proyecto(['tsx'], true))?.comandos, ['npm ci --no-audit --no-fund', 'npm install --no-audit --no-fund']);
  assert.equal(reparacionPara('', proyecto(['@playwright/test', 'tsx'])), null);
});

test('si falta el navegador de Playwright lo descarga', () => {
  const raiz = proyecto(['@playwright/test', 'tsx']);

  assert.deepEqual(reparacionPara("browserType.launch: Executable doesn't exist at C:/x. Run npx playwright install", raiz)?.comandos, ['npx --no-install playwright install chromium']);
  assert.equal(reparacionPara('Error: expect(locator).toBeVisible() failed', raiz), null);
});

test('reparar prueba el siguiente comando si el primero falla y avisa lo que hace', async () => {
  const hechos: string[] = [];
  const avisos: string[] = [];
  const arreglado = await reparar('', proyecto([], true), (texto) => avisos.push(texto), async (comando) => {
    hechos.push(comando);
    return !comando.startsWith('npm ci');
  });

  assert.equal(arreglado, true);
  assert.deepEqual(hechos, ['npm ci --no-audit --no-fund', 'npm install --no-audit --no-fund']);
  assert.match(avisos[0], /Instalando/);
});

test('no instala con npm en un proyecto que usa otro gestor', () => {
  for (const candado of ['yarn.lock', 'pnpm-lock.yaml', 'bun.lock']) {
    const raiz = proyecto([]);
    fs.writeFileSync(path.join(raiz, candado), '');
    assert.equal(reparacionPara('', raiz), null);
  }
});

test('Claude no puede cambiar lo que decide qué se instala', () => {
  const fuente = fs.readFileSync(path.join(__dirname, '..', 'ui', 'servidor', 'automatizacion.ts'), 'utf8');
  const protegidos = /const PROTEGIDOS = \[([^\]]+)\]/.exec(fuente)![1];
  for (const ruta of ['package.json', 'package-lock.json', '.npmrc', 'npm-shrinkwrap.json']) assert.match(protegidos, new RegExp(`'(\\*\\*/)?${ruta.replaceAll('.', '\\.')}'`));
});
