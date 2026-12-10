import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { restaurarPerdidas, tomarCopia } from '../ui/servidor/proteccion';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'proteccion-'));
const escribir = (ruta: string, texto: string): void => {
  fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
  fs.writeFileSync(path.join(raiz, ruta), texto);
};
const leer = (ruta: string): string => fs.readFileSync(path.join(raiz, ruta), 'utf8');

after(() => fs.rmSync(raiz, { recursive: true, force: true }));

test('agregar líneas y crear archivos se permite; cambiar o borrar líneas se revierte', () => {
  escribir('pages/agregado.ts', 'a\r\nb\r\n');
  escribir('pages/cambiado.ts', 'a\nb\n');
  escribir('pages/borrado.ts', 'a\n');
  escribir('pages/delUsuario.ts', 'a\n');
  const copia = tomarCopia(raiz);
  escribir('pages/agregado.ts', 'a\nnueva\nb\n');
  escribir('pages/cambiado.ts', 'a\nB\n');
  fs.rmSync(path.join(raiz, 'pages/borrado.ts'));
  escribir('pages/delUsuario.ts', 'editado por el usuario\n');
  escribir('pages/nuevo.ts', 'x\n');
  const tocados = ['pages/agregado.ts', 'pages/cambiado.ts', 'pages/borrado.ts', 'pages/nuevo.ts'];
  assert.deepEqual(restaurarPerdidas(raiz, copia, tocados).sort(), ['pages/borrado.ts', 'pages/cambiado.ts']);
  assert.equal(leer('pages/agregado.ts'), 'a\nnueva\nb\n');
  assert.equal(leer('pages/cambiado.ts'), 'a\nb\n');
  assert.equal(leer('pages/borrado.ts'), 'a\n');
  assert.equal(leer('pages/delUsuario.ts'), 'editado por el usuario\n');
  assert.equal(leer('pages/nuevo.ts'), 'x\n');
});
