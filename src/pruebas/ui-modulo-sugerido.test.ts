import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduloSugerido } from '../ui/web/nombres.js';

test('propone la carpeta a partir del nombre del archivo', () => {
  assert.equal(moduloSugerido('R400 salas.pdf', 'R400'), 'salas');
  assert.equal(moduloSugerido('Plan de pruebas R12 - Carga Documentos.xlsx', 'R12'), 'cargaDocumentos');
  assert.equal(moduloSugerido('R100_matriz_de_casos.csv', 'R100'), 'general');
  assert.equal(moduloSugerido('uno dos tres cuatro cinco.xlsx', 'x'), 'general');
  assert.equal(moduloSugerido(undefined, undefined), 'general');
});
