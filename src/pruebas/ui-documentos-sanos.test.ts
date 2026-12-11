import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { conRespaldo, exigirDocumentoSano } from '../ui/servidor/formatos';

test('un archivo dañado se rechaza antes de gastar tokens', () => {
  assert.throws(() => exigirDocumentoSano('.pdf', Buffer.from('%PDF-1.4 basura')), /dañado/);
  assert.throws(() => exigirDocumentoSano('.png', Buffer.from('hola')), /dañado/);
  assert.throws(() => exigirDocumentoSano('.txt', Buffer.from('  \n ')), /dañado/);
  assert.throws(() => exigirDocumentoSano('.pdf', Buffer.alloc(0)), /vacío/);
  assert.doesNotThrow(() => exigirDocumentoSano('.pdf', Buffer.from('%PDF-1.4\n1 0 obj\n%%EOF\n')));
  assert.doesNotThrow(() => exigirDocumentoSano('.md', Buffer.from('# Caso 1')));
});

test('si la lectura falla se conservan los casos anteriores', async () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'runly-respaldo-'));
  const casos = path.join(carpeta, 'casos.json');
  fs.writeFileSync(casos, 'anteriores');
  await assert.rejects(conRespaldo(casos, async () => { fs.writeFileSync(casos, 'a medias'); throw new Error('falló'); }));
  assert.equal(fs.readFileSync(casos, 'utf-8'), 'anteriores');
  fs.rmSync(carpeta, { recursive: true, force: true });
});
