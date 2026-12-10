import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { avisos } from '../ui/servidor/ejecucion';
import { iniciarServidor } from '../ui/servidor/servidor';

test('Cerrar Runly avisa que hay que apagar y no acepta pedidos de otros sitios', async () => {
  const servidor = await iniciarServidor(0);
  const base = `http://127.0.0.1:${servidor.puerto}`;
  let apagados = 0;
  avisos.on('apagar', () => apagados++);

  const ajeno = await fetch(`${base}/api/apagar`, { method: 'POST', headers: { Origin: 'http://otro.example' } });
  assert.equal(ajeno.status, 403);
  assert.equal(apagados, 0);

  const aviso = once(avisos, 'apagar');
  assert.equal((await fetch(`${base}/api/apagar`, { method: 'POST' })).status, 200);
  await aviso;
  assert.equal(apagados, 1);
  await servidor.cerrar();
});
