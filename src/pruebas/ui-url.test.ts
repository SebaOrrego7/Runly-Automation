import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { urlDelSistema } from '../ui/servidor/requerimientos';

test('la dirección de ejemplo de la plantilla cuenta como sin configurar', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'url-'));
  const ruta = path.join(raiz, 'src', 'resources', 'config.properties');
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, 'app.url=https://example.com/login\n');
  assert.equal(urlDelSistema(raiz), '');
  fs.writeFileSync(ruta, 'app.url=http://127.0.0.1:4600/\n');
  assert.equal(urlDelSistema(raiz), 'http://127.0.0.1:4600/');
  fs.rmSync(raiz, { recursive: true, force: true });
});
