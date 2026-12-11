import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { quitarDocumento } from '../ui/servidor/documentos';

test('quita un documento de apoyo sin salir de su carpeta', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'runly-docs-'));
  const carpeta = path.join(base, 'documentos');
  fs.mkdirSync(carpeta);
  for (const nombre of ['documentos/manual.docx', 'documentos/manual.docx.txt', 'fuera.txt']) fs.writeFileSync(path.join(base, nombre), 'x');
  assert.throws(() => quitarDocumento(carpeta, '../fuera.txt'), /ya no está/);
  quitarDocumento(carpeta, 'manual.docx');
  assert.deepEqual(fs.readdirSync(carpeta), []);
  assert.ok(fs.existsSync(path.join(base, 'fuera.txt')));
  fs.rmSync(base, { recursive: true, force: true });
});
