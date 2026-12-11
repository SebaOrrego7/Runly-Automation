import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { guardarEdicion, leerParaEditar } from '../ui/servidor/editor';

test('guarda solo archivos de la automatización y avisa si cambiaron entretanto', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-'));
  const destino = path.join(raiz, 'paso.ts');
  fs.writeFileSync(destino, 'uno\r\ndos\r\n');
  const tocadas = ['paso.ts', '.env.local', '../fuera.ts'];
  const { texto, huella } = leerParaEditar(raiz, 'paso.ts', tocadas);
  assert.equal(texto, 'uno\ndos\n');
  guardarEdicion(raiz, 'paso.ts', tocadas, 'tres\n', huella);
  assert.equal(fs.readFileSync(destino, 'utf-8'), 'tres\r\n');
  assert.throws(() => guardarEdicion(raiz, 'paso.ts', tocadas, 'cuatro\n', huella), /cambió/);
  for (const ruta of ['otro.ts', '.env.local', '../fuera.ts']) assert.throws(() => leerParaEditar(raiz, ruta, tocadas), /no se puede/);
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('avisa de un error de sintaxis antes de guardar y deja forzarlo', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-'));
  const destino = path.join(raiz, 'paso.ts');
  fs.writeFileSync(destino, 'const uno = 1;\n');
  const { huella } = leerParaEditar(raiz, 'paso.ts', ['paso.ts']);

  assert.throws(() => guardarEdicion(raiz, 'paso.ts', ['paso.ts'], 'const uno = 1;\nconst roto = ;\n', huella), /línea 2/);
  assert.equal(fs.readFileSync(destino, 'utf-8'), 'const uno = 1;\n');
  guardarEdicion(raiz, 'paso.ts', ['paso.ts'], 'const roto = ;\n', huella, true);
  assert.equal(fs.readFileSync(destino, 'utf-8'), 'const roto = ;\n');
  fs.rmSync(raiz, { recursive: true, force: true });
});
