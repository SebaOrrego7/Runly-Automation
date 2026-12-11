import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { copiaSinClaves } from '../ui/servidor/formatos';

test('lo que Claude lee de un documento ya va sin las claves', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'documento-'));

  const copia = copiaSinClaves(path.join(raiz, 'casos.md'), 'CP001\nUsuario: ana\nClave: Demo.123-x', raiz);

  assert.equal(path.basename(copia), 'casos.texto.txt');
  assert.equal(fs.readFileSync(copia, 'utf-8'), 'CP001\nUsuario: ana\nClave: qa.clave');
  assert.match(fs.readFileSync(path.join(raiz, 'src', 'resources', 'config.local.properties'), 'utf-8'), /^qa\.clave=Demo\.123-x$/m);
  fs.rmSync(raiz, { recursive: true, force: true });
});
