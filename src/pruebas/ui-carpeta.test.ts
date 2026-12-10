import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { detectarProyecto, esCarpetaPersonal } from '../ui/servidor/perfil';
import { carpetaNueva } from '../ui/servidor/proyecto';

test('reconoce las carpetas personales, donde no se crea ni se recorre nada', () => {
  const casa = path.join(os.tmpdir(), 'usuario');
  for (const ruta of [casa, path.dirname(casa), path.parse(casa).root, path.join(casa, 'Desktop'), path.join(casa, 'Documents'), path.join(casa, 'OneDrive', 'Escritorio')]) {
    assert.equal(esCarpetaPersonal(ruta, casa), true, ruta);
  }
  assert.equal(esCarpetaPersonal(path.join(casa, 'Documents', 'mi-proyecto'), casa), false);
});

test('en la carpeta de usuario no recorre los archivos', () => {
  const inicio = Date.now();
  const deteccion = detectarProyecto(os.homedir());

  assert.equal(deteccion.situacion, 'personal');
  assert.deepEqual(deteccion.ejemplos, []);
  assert.ok(Date.now() - inicio < 1000);
});

test('la carpeta nueva solo acepta un nombre simple y no pisa lo que ya existe', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'nueva-'));
  fs.mkdirSync(path.join(raiz, 'ocupada'));
  fs.writeFileSync(path.join(raiz, 'ocupada', 'algo.txt'), 'x');

  assert.equal(carpetaNueva(raiz, '  mis pruebas '), path.join(raiz, 'mis pruebas'));
  for (const nombre of ['', '..', '../fuera', 'a/b', 'C:\\otra', '.git', 'ocupada']) {
    assert.throws(() => carpetaNueva(raiz, nombre), nombre);
  }
  fs.rmSync(raiz, { recursive: true, force: true });
});
