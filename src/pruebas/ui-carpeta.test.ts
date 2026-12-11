import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { detectarProyecto, esCarpetaPersonal } from '../ui/servidor/perfil';
import { carpetaNueva, esRutaLocal, listarCarpetas, problemaDeDestino } from '../ui/servidor/proyecto';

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

test('el selector lista solo carpetas y avisa cuando una no sirve para un proyecto nuevo', () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'casa-'));
  for (const nombre of ['Documents', 'vacia', 'ocupada', '.oculta', 'node_modules']) fs.mkdirSync(path.join(casa, nombre));
  fs.writeFileSync(path.join(casa, 'ocupada', 'algo.js'), 'x');
  fs.writeFileSync(path.join(casa, 'suelto.txt'), 'x');

  const lista = listarCarpetas(casa, casa);
  assert.deepEqual(lista.carpetas, ['Documents', 'ocupada', 'vacia']);
  assert.match(lista.problema, /personal/);
  assert.equal(listarCarpetas(path.join(casa, 'no-existe'), casa).ruta, casa);
  assert.equal(listarCarpetas(path.join(casa, 'vacia'), casa).problema, '');
  assert.match(listarCarpetas(path.join(casa, 'ocupada'), casa).problema, /Ya tiene cosas/);
  assert.equal(esRutaLocal('\\\\servidor\\recurso'), false);
  assert.equal(esRutaLocal('//servidor/recurso'), false);
  assert.equal(esRutaLocal(casa), true);
  assert.equal(listarCarpetas('\\\\servidor\\recurso', casa).ruta, casa);
  fs.rmSync(casa, { recursive: true, force: true });
});

test('un proyecto de Runly ya creado se puede volver a elegir', () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'casa-'));
  const carpeta = path.join(casa, 'proyecto');
  fs.mkdirSync(path.join(carpeta, 'node_modules'), { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'runly.json'), JSON.stringify({ tipo: 'plantilla' }));

  assert.equal(problemaDeDestino(carpeta, casa), '');
  fs.rmSync(casa, { recursive: true, force: true });
});

test('al abrir otro proyecto acepta carpetas con cosas, pero no las personales', () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'casa-'));
  const proyecto = path.join(casa, 'Documents', 'mi-repo');
  fs.mkdirSync(proyecto, { recursive: true });
  fs.writeFileSync(path.join(proyecto, 'package.json'), '{}');

  assert.match(listarCarpetas(proyecto, casa).problema, /Ya tiene cosas/);
  assert.equal(listarCarpetas(proyecto, casa, true).problema, '');
  assert.match(listarCarpetas(casa, casa, true).problema, /carpeta personal/);
  fs.rmSync(casa, { recursive: true, force: true });
});
