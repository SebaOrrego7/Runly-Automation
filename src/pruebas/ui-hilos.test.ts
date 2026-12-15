import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { anotarHilo, leerHilo, reiniciarHilo, ultimoParrafo } from '../ui/servidor/hilos';

test('el hilo de un caso guarda los mensajes y la sesión, y se puede reiniciar', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'hilos-'));
  assert.deepEqual(leerHilo('R1', 'CP001', raiz), { mensajes: [] });
  anotarHilo('R1', 'CP001', { mensaje: { de: 'tú', texto: 'el botón ahora se llama Guardar' } }, raiz);
  anotarHilo('R1', 'CP001', { mensaje: { de: 'runly', resultado: 'falló', texto: 'No encontró el botón' }, sesion: 'abc' }, raiz);
  const hilo = leerHilo('R1', 'CP001', raiz);
  assert.equal(hilo.sesion, 'abc');
  assert.deepEqual(hilo.mensajes.map((mensaje) => [mensaje.de, mensaje.resultado]), [['tú', undefined], ['runly', 'falló']]);
  assert.deepEqual(leerHilo('R1', 'CP002', raiz), { mensajes: [] });
  reiniciarHilo('R1', 'CP001', raiz);
  assert.deepEqual(leerHilo('R1', 'CP001', raiz), { mensajes: [] });
});

test('de lo que dice Claude se guarda el último párrafo', () => {
  assert.equal(ultimoParrafo('Leí el archivo.\n\nCambié **btnGuardar** en `LoginPage`.'), 'Cambié btnGuardar en LoginPage.');
  assert.equal(ultimoParrafo(''), '');
});
