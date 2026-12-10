import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { ganarMonedas } from '../ui/servidor/monedas';

const archivo = (): string => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'monedas-')), 'monedas.json');

test('saludar da una moneda al día en cada proyecto y se suman en la misma billetera', () => {
  const billetera = archivo();

  assert.deepEqual(ganarMonedas({ proyecto: '/uno', saludo: true }, '2026-01-01', billetera), { monedas: 1, ganadas: 1 });
  assert.deepEqual(ganarMonedas({ proyecto: '/uno', saludo: true }, '2026-01-01', billetera), { monedas: 1, ganadas: 0 });
  assert.deepEqual(ganarMonedas({ proyecto: '/dos', saludo: true }, '2026-01-01', billetera), { monedas: 2, ganadas: 1 });
  assert.deepEqual(ganarMonedas({ proyecto: '/uno', saludo: true }, '2026-01-02', billetera), { monedas: 3, ganadas: 1 });
});

test('cada caso automatizado da una moneda una sola vez', () => {
  const billetera = archivo();

  assert.deepEqual(ganarMonedas({ proyecto: '/uno', casos: ['plan/CP001', 'plan/CP002'] }, '2026-01-01', billetera), { monedas: 2, ganadas: 2 });
  assert.deepEqual(ganarMonedas({ proyecto: '/uno', casos: ['plan/CP001', 'plan/CP003'] }, '2026-01-05', billetera), { monedas: 3, ganadas: 1 });
});

test('las monedas que ya tenías se conservan al crear la billetera, y solo entonces', () => {
  const billetera = archivo();

  assert.equal(ganarMonedas({ proyecto: '/uno', previas: 7 }, '2026-01-01', billetera).monedas, 7);
  assert.equal(ganarMonedas({ proyecto: '/uno', previas: 90 }, '2026-01-01', billetera).monedas, 7);
});
