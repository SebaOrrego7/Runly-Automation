import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { actualizarAhora, buscarVersionNueva, esMasNueva } from '../ui/servidor/actualizar';

const base = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cache-')), 'plugins', 'cache', 'runly', 'runly');
const instalar = (version: string): string => {
  const guion = path.join(base, version, 'dist', 'runly.cjs');
  fs.mkdirSync(path.dirname(guion), { recursive: true });
  fs.writeFileSync(guion, '');
  return guion;
};
const actual = instalar('1.0.0');

test('compara versiones por número y descarta las mal escritas', () => {
  assert.equal(esMasNueva('0.10.0', '0.9.9'), true);
  assert.equal(esMasNueva('1.0.0', '1.0.0'), false);
  assert.equal(esMasNueva('../../x', '1.0.0'), false);
});

test('si GitHub tiene una versión nueva, actualiza el plugin y abre esa', async () => {
  const pedidos: string[] = [];

  const nueva = await buscarVersionNueva(actual, async () => '1.0.1', (argumentos) => {
    pedidos.push(argumentos.join(' '));
    if (argumentos[1] === 'update') instalar('1.0.1');
    return true;
  });

  assert.deepEqual(pedidos, ['plugin marketplace update runly', 'plugin update runly@runly']);
  assert.equal(nueva, path.join(base, '1.0.1', 'dist', 'runly.cjs'));
});

test('sin versión nueva, sin red o fuera del plugin instalado no toca nada', async () => {
  const noDebe = (): boolean => assert.fail('no debía actualizar');
  const ultima = path.join(base, '1.0.1', 'dist', 'runly.cjs');

  assert.equal(await buscarVersionNueva(ultima, async () => '1.0.1', noDebe), null);
  assert.equal(await buscarVersionNueva(ultima, async () => '', noDebe), null);
  assert.equal(await buscarVersionNueva(path.join('repo', 'dist', 'runly.cjs'), async () => '9.9.9', noDebe), null);
  assert.equal(await buscarVersionNueva(actual, async () => '', noDebe), ultima);
  fs.rmSync(base, { recursive: true, force: true });
});

test('actualizar a mano dice qué hacer si no puede correr Claude', () => {
  assert.match(actualizarAhora('repo', () => false), /\/plugin marketplace update runly/);
  assert.equal(actualizarAhora('repo', () => true), 'Runly quedó actualizado.');
});

test('si la descarga falla de forma pasajera, insiste antes de rendirse', () => {
  const pedidos: string[] = [];
  const mensaje = actualizarAhora('repo', (argumentos) => {
    pedidos.push(argumentos.join(' '));
    return pedidos.length > 1;
  });

  assert.equal(mensaje, 'Runly quedó actualizado.');
  assert.deepEqual(pedidos, ['plugin marketplace update runly', 'plugin marketplace update runly', 'plugin update runly@runly']);
});
