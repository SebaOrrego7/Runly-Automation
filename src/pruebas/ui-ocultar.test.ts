import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { guardarEnEntorno, ocultarDeGit } from '../ui/servidor/secretos';

const nuevo = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'ocultar-'));

test('lo que Runly guarda en target no aparece en git', () => {
  const raiz = nuevo();
  execFileSync('git', ['init', '-q'], { cwd: raiz });
  ocultarDeGit(raiz);
  fs.writeFileSync(path.join(raiz, 'target', 'ui', 'servidor.json'), '{}');
  fs.writeFileSync(path.join(raiz, 'target', 'runly', 'estado.json'), '{}');

  assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: raiz }).toString(), '');
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('una contraseña con comillas se lee igual desde .env.local', () => {
  const raiz = nuevo();
  const clave = 'a\'b"c #1';
  guardarEnEntorno(raiz, new Map([['QA_PRUEBA_COMILLAS', clave]]));
  process.loadEnvFile(path.join(raiz, '.env.local'));

  assert.equal(process.env.QA_PRUEBA_COMILLAS, clave);
  fs.rmSync(raiz, { recursive: true, force: true });
});
