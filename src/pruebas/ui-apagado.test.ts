import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debeApagarse } from '../ui/servidor/servidor';

test('el automatizador oculto se apaga solo sin pestañas abiertas ni ejecución, pasado el tiempo de espera', () => {
  const minuto = 60_000;
  assert.equal(debeApagarse({ pestanas: 0, ejecutando: false, sinPestanasDesde: 0, ahora: minuto + 1 }), true);
  assert.equal(debeApagarse({ pestanas: 0, ejecutando: false, sinPestanasDesde: 0, ahora: minuto - 1 }), false);
  assert.equal(debeApagarse({ pestanas: 1, ejecutando: false, sinPestanasDesde: 0, ahora: 10 * minuto }), false);
  assert.equal(debeApagarse({ pestanas: 0, ejecutando: true, sinPestanasDesde: 0, ahora: 10 * minuto }), false);
});
