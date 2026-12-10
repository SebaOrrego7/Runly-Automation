import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { carpetaDeTrabajo, problemaDeNode } from '../ui/servidor/lanzar';

test('avisa si Node es muy antiguo', () => {
  assert.equal(problemaDeNode('22.1.0'), '');
  assert.match(problemaDeNode('18.20.0'), /Node 22/);
});

test('abre la carpeta automatizacion cuando las pruebas viven ahí', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'lanzar-'));
  assert.equal(carpetaDeTrabajo(raiz), raiz);

  fs.mkdirSync(path.join(raiz, 'automatizacion'));
  fs.writeFileSync(path.join(raiz, 'runly.json'), JSON.stringify({ tipo: 'subcarpeta' }));

  assert.equal(carpetaDeTrabajo(raiz), path.join(raiz, 'automatizacion'));
  fs.rmSync(raiz, { recursive: true, force: true });
});
