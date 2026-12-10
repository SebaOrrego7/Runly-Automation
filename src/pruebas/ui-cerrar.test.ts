import assert from 'node:assert/strict';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { cerrarAbiertos } from '../ui/servidor/cerrar';

async function falso(automatizando: boolean, esRunly = true) {
  let enCurso = automatizando;
  const pedidos: string[] = [];
  const servidor = http.createServer((req, res) => {
    pedidos.push(`${req.method} ${req.url}`);
    res.setHeader('Connection', 'close');
    if (req.url === '/api/apagar' && enCurso) {
      res.statusCode = 409;
      return res.end(JSON.stringify({ error: 'Detén lo que está corriendo antes de cerrar Runly.' }));
    }
    if (req.url === '/api/automatizacion/detener') setTimeout(() => { enCurso = false; }, 300);
    const cuerpo = req.url === '/api/proyecto' ? (esRunly ? { nombre: 'demo', ruta: 'demo' } : {}) : req.url === '/api/automatizacion' ? { automatizacion: { enCurso } } : { ok: true };
    res.end(JSON.stringify(cuerpo));
  });
  await new Promise<void>((resolver) => servidor.listen(0, '127.0.0.1', resolver));
  return { puerto: (servidor.address() as AddressInfo).port, pedidos, cerrar: () => servidor.close() };
}

test('cierra los Runly abiertos y deja los que están automatizando u otros programas', async () => {
  const libre = await falso(false);
  const ocupado = await falso(true);
  const ajeno = await falso(false, false);

  const resultado = await cerrarAbiertos([libre.puerto, ocupado.puerto, ajeno.puerto]);

  assert.deepEqual(resultado.cerrados.map((item) => item.puerto), [libre.puerto]);
  assert.deepEqual(resultado.ocupados.map((item) => item.puerto), [ocupado.puerto]);
  assert.ok(libre.pedidos.includes('POST /api/apagar'));
  assert.ok(!ocupado.pedidos.includes('POST /api/apagar') && !ajeno.pedidos.includes('POST /api/apagar'));
  for (const servidor of [libre, ocupado, ajeno]) servidor.cerrar();
});

test('al forzar detiene la automatización y solo entonces lo da por cerrado', async () => {
  const ocupado = await falso(true);

  const resultado = await cerrarAbiertos([ocupado.puerto], true);

  assert.deepEqual(resultado.cerrados.map((item) => item.puerto), [ocupado.puerto]);
  assert.ok(ocupado.pedidos.includes('POST /api/automatizacion/detener'));
  assert.equal(ocupado.pedidos.at(-1), 'POST /api/apagar');
  ocupado.cerrar();
});
