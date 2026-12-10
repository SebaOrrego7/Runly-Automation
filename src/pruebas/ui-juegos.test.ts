import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearTablero, destapar, ganado, vecinas } from '../ui/web/tablero.js';

test('el primer clic nunca tiene un bug cerca y los números cuentan los vecinos', () => {
  for (let vuelta = 0; vuelta < 50; vuelta++) {
    const tablero = crearTablero(9, 9, 12, 40);

    assert.equal(tablero.celdas.filter((celda) => celda.bug).length, 12);
    for (const indice of [40, ...vecinas(tablero, 40)]) assert.equal(tablero.celdas[indice].bug, false);
    tablero.celdas.forEach((celda, indice) => assert.equal(celda.cerca, vecinas(tablero, indice).filter((otra) => tablero.celdas[otra].bug).length));
  }
});

test('destapar una zona vacía abre sus vecinas, y se gana al abrir todo lo sano', () => {
  const tablero = crearTablero(4, 4, 1, 0, () => 0.999);

  assert.equal(destapar(tablero, 0), 'sigue');
  assert.ok(tablero.celdas.filter((celda) => celda.abierta).length > 1);
  tablero.celdas.forEach((celda, indice) => { if (!celda.bug) destapar(tablero, indice); });
  assert.equal(ganado(tablero), true);
  assert.equal(destapar(tablero, tablero.celdas.findIndex((celda) => celda.bug)), 'bug');
});
