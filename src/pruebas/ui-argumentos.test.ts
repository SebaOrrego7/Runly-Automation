import assert from 'node:assert/strict';
import { test } from 'node:test';
import { revisarArgumentos } from '../ui/servidor/argumentos';

test('una opción mal escrita o de ayuda no arranca el servidor', () => {
  assert.equal(revisarArgumentos(['--cerar'], '1.0.0')?.codigo, 1);
  assert.equal(revisarArgumentos(['--puerto', 'abc'], '1.0.0')?.codigo, 1);
  assert.match(revisarArgumentos(['--help'], '1.0.0')!.texto, /--cerrar/);
  assert.deepEqual(revisarArgumentos(['--version'], '1.2.3'), { texto: 'Runly 1.2.3', codigo: 0 });
  for (const validas of [[], ['--lanzar', '--sin-abrir'], ['--oculto', '--sin-abrir', '--sin-actualizar', '--puerto', '4325'], ['--ruta', '#/documentacion'], ['--cerrar', '--forzar'], ['--plantilla']]) {
    assert.equal(revisarArgumentos(validas, '1.0.0'), null, validas.join(' '));
  }
});
