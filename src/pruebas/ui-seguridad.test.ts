import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, test } from 'node:test';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'seguridad-'));
const inicial = process.cwd();
let base = '';
let cerrar: () => Promise<void>;

const escribir = (ruta: string, texto: string): void => {
  fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
  fs.writeFileSync(path.join(raiz, ruta), texto);
};

before(async () => {
  escribir('target/runly/documentacion/plan/plan-evidencia.html', '<p>x</p>');
  escribir('target/ui/navegador-claude/Default/Cookies', 'secreto');
  escribir('target/ui/automatizacion.json', '{}');
  escribir('secreto.txt', 'no');
  process.chdir(raiz);
  const servidor = await require('../ui/servidor/servidor').iniciarServidor(0);
  base = `http://127.0.0.1:${servidor.puerto}`;
  cerrar = servidor.cerrar;
});

after(async () => {
  await cerrar();
  process.chdir(inicial);
});

test('la pantalla solo ejecuta sus propios scripts y no se puede enmarcar', async () => {
  const respuesta = await fetch(`${base}/`);
  const politica = respuesta.headers.get('content-security-policy') ?? '';

  assert.match(politica, /default-src 'self'/);
  assert.match(politica, /script-src 'self';/);
  assert.match(politica, /frame-ancestors 'none'/);
  assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff');
  assert.doesNotMatch(await respuesta.text(), /<script>/);
});

test('un documento de evidencia no puede ejecutar scripts', async () => {
  const respuesta = await fetch(`${base}/target/runly/documentacion/plan/plan-evidencia.html`);

  assert.equal(respuesta.status, 200);
  assert.match(respuesta.headers.get('content-security-policy') ?? '', /default-src 'none'/);
});

test('escribir la ruta con otras mayúsculas no quita la protección del documento', async () => {
  const respuesta = await fetch(`${base}/target/Runly/Documentacion/plan/plan-evidencia.html`);

  assert.ok(respuesta.status === 404 || /default-src 'none'/.test(respuesta.headers.get('content-security-policy') ?? ''));
});

test('el perfil del navegador y los archivos fuera de las carpetas públicas no se entregan', async () => {
  assert.equal((await fetch(`${base}/target/ui/navegador-claude/Default/Cookies`)).status, 404);
  assert.notEqual((await fetch(`${base}/target/UI/Navegador-Claude/Default/Cookies`)).status, 200);
  assert.notEqual((await fetch(`${base}/target/ui./navegador-claude/Default/Cookies`)).status, 200);
  assert.equal((await fetch(`${base}/target/..%2fsecreto.txt`)).status, 404);
  assert.equal((await fetch(`${base}/target/%2e%2e/secreto.txt`)).status, 404);
});

test('otra página no puede usar la API', async () => {
  const respuesta = await fetch(`${base}/api/detener`, { method: 'POST', headers: { Origin: 'https://otro.ejemplo' } });

  assert.equal(respuesta.status, 403);
});
