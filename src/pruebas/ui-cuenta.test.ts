import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { cancelarAcceso, entregarCodigo, estadoDelAcceso, iniciarAcceso, puedeCambiarCuenta } from '../ui/servidor/asistente';

const falso = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acceso-')), 'claude.js');
fs.writeFileSync(falso, `console.log("If the browser didn't open, visit:\\nhttps://claude.ai/oauth/authorize?x=1");
process.stdin.once('data', (d) => process.exit(String(d).trim() === 'codigo-bueno-123' ? 0 : 1));`);
const hasta = async (estado: string): Promise<void> => {
  for (let i = 0; i < 100 && estadoDelAcceso().acceso !== estado; i += 1) await new Promise((listo) => setTimeout(listo, 50));
  assert.equal(estadoDelAcceso().acceso, estado);
};

test('se puede cambiar de cuenta sin automatización o con ella en pausa, no mientras Claude trabaja', () => {
  assert.equal(puedeCambiarCuenta(null), true);
  assert.equal(puedeCambiarCuenta({ enCurso: false }), true);
  assert.equal(puedeCambiarCuenta({ enCurso: true, pausa: 'Sin cuota' }), true);
  assert.equal(puedeCambiarCuenta({ enCurso: true }), false);
});

test('inicia sesión sin abrir una terminal: entrega el enlace y recibe el código', async () => {
  await iniciarAcceso([process.execPath, falso]);
  assert.deepEqual(estadoDelAcceso(), { acceso: 'esperando', enlace: 'https://claude.ai/oauth/authorize?x=1' });

  entregarCodigo('codigo-bueno-123');
  await hasta('listo');
});

test('un código equivocado o raro avisa, y cancelar corta el inicio de sesión', async () => {
  await iniciarAcceso([process.execPath, falso]);
  assert.throws(() => entregarCodigo('dos\nlineas'), /código/i);
  entregarCodigo('codigo-malo-123');
  await hasta('fallo');

  await iniciarAcceso([process.execPath, falso]);
  cancelarAcceso();
  assert.deepEqual(estadoDelAcceso(), { acceso: '', enlace: '' });
});
