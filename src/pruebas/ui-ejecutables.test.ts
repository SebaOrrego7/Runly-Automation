import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incompleto, pasosPendientes } from '../ui/web/ejecutables.js';

test('un caso con pasos sin automatizar no se puede ejecutar', () => {
  assert.equal(incompleto({ escenarios: [{ pasosSinDefinir: 0 }, { pasosSinDefinir: 2 }] }), true);
  assert.equal(incompleto({ escenarios: [{ pasosSinDefinir: 0 }, {}] }), false);
});

test('cuenta los pasos pendientes en singular y plural', () => {
  assert.equal(pasosPendientes(1), '1 paso por automatizar');
  assert.equal(pasosPendientes(3), '3 pasos por automatizar');
});
