import assert from 'node:assert/strict';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { cerrarAbiertos } from '../ui/servidor/cerrar';

async function falso(enCurso: boolean, esRunly = true) {
  const pedidos: string[] = [];
  const servidor = http.createServer((req, res) => {
    pedidos.push(`${req.method} ${req.url}`);
    const cuerpo = req.url === '/api/proyecto' ? (esRunly ? { nombre: 'demo', ruta: 'demo' } : {}) : req.url === '/api/automatizacion' ? { automatizacion: { enCurso } } : { ok: true };
    res.setHeader('Connection', 'close');
    res.end(JSON.stringify(cuerpo));
  });
  await new Promise<void>((resolver) => servidor.listen(0, '127.0.0.1', resolver));
  return { puerto: (servidor.address() as AddressInfo).port, pedidos, cerrar: () => servidor.close() };
}

test('cierra los Runly abiertos y deja los que están automatizando u otros programas', async () => {
  const libre = await falso(false);
  const ocupado = await falso(true);
  const ajeno = await falso(false, false);
  const puertos = [libre.puerto, ocupado.puerto, ajeno.puerto];

  const resultado = await cerrarAbiertos(puertos);

  assert.deepEqual(resultado.cerrados.map((item) => item.puerto), [libre.puerto]);
  assert.deepEqual(resultado.ocupados.map((item) => item.puerto), [ocupado.puerto]);
  assert.ok(libre.pedidos.includes('POST /api/apagar'));
  assert.ok(!ocupado.pedidos.includes('POST /api/apagar') && !ajeno.pedidos.includes('POST /api/apagar'));

  assert.deepEqual((await cerrarAbiertos([ocupado.puerto], true)).cerrados.map((item) => item.puerto), [ocupado.puerto]);
  for (const servidor of [libre, ocupado, ajeno]) servidor.cerrar();
});
