import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nombreDeTraza } from '../ui/servidor/evidencias';

test('las trazas se muestran con el nombre del escenario', () => {
  const carpeta = 'src-features-R100-salasQa--86481-r-una-sala-Agregar-una-sala';
  assert.equal(nombreDeTraza(carpeta, ['Agregar', 'Agregar una sala']), 'Agregar una sala');
  assert.equal(nombreDeTraza(carpeta, []), 'r una sala Agregar una sala');
});
