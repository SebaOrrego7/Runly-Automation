import assert from 'node:assert/strict';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import { resolverRutaSegura, RutaNoPermitida } from '../ui/servidor/archivos';
import { iniciarServidor } from '../ui/servidor/servidor';

let servidor: Awaited<ReturnType<typeof iniciarServidor>>;

before(async () => {
  servidor = await iniciarServidor(0);
});

after(async () => {
  await servidor.cerrar();
});

test('las rutas que salen de las carpetas permitidas se rechazan', () => {
  for (const ruta of ['../package.json', 'C:\\Windows\\win.ini', '/etc/passwd', 'planillas/../src/config/config.ts',
    'src/featuresX/a.feature', 'package.json']) {
    assert.throws(() => resolverRutaSegura(ruta), RutaNoPermitida, ruta);
  }
});

test('las rutas dentro de planillas, features y target se aceptan', () => {
  assert.equal(resolverRutaSegura('planillas/R100/a.xlsx'), path.resolve('planillas', 'R100', 'a.xlsx'));
  assert.equal(resolverRutaSegura('target/ui/estado.json'), path.resolve('target', 'ui', 'estado.json'));
  assert.equal(resolverRutaSegura('src\\features\\login\\login.feature'), path.resolve('src', 'features', 'login', 'login.feature'));
});

test('el servidor responde la salud', async () => {
  const respuesta = await fetch(`http://127.0.0.1:${servidor.puerto}/api/salud`);
  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), { ok: true, pid: process.pid });
});

test('los estáticos no permiten salir de su carpeta', async () => {
  const respuesta = await fetch(`http://127.0.0.1:${servidor.puerto}/iconos/..%2F..%2F..%2Fpackage.json`);
  assert.equal(respuesta.status, 404);
});

test('una ruta de la API que no existe responde 404', async () => {
  const respuesta = await fetch(`http://127.0.0.1:${servidor.puerto}/api/no-existe`);
  assert.equal(respuesta.status, 404);
});
