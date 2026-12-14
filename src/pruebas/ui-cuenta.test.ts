import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { cancelarAcceso, entregarCodigo, estadoDelAcceso, iniciarAcceso, navegadorPrivado, puedeCambiarCuenta } from '../ui/servidor/asistente';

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

test('para otra cuenta no abre el navegador de siempre y abre el enlace en una ventana privada', async () => {
  const testigo = path.join(path.dirname(falso), 'testigo.js');
  const registro = path.join(path.dirname(falso), 'navegador.txt');
  fs.writeFileSync(testigo, `require('node:fs').writeFileSync(${JSON.stringify(registro)}, process.env.BROWSER || '');
console.log('https://claude.ai/oauth/authorize?x=2');
process.stdin.once('data', () => process.exit(0));`);
  const abiertos: string[] = [];
  await iniciarAcceso([process.execPath, testigo], (enlace) => abiertos.push(enlace) > 0);
  assert.equal(fs.readFileSync(registro, 'utf8'), process.execPath);
  assert.deepEqual(abiertos, ['https://claude.ai/oauth/authorize?x=2']);
  assert.deepEqual(estadoDelAcceso(), { acceso: 'esperando', enlace: 'https://claude.ai/oauth/authorize?x=2', privada: true });
  cancelarAcceso();

  await iniciarAcceso([process.execPath, testigo]);
  assert.equal(fs.readFileSync(registro, 'utf8'), process.env.BROWSER ?? '');
  cancelarAcceso();
});

test('elige Chrome o Edge en modo privado y ninguno si no están', () => {
  const env = { ProgramFiles: 'C:\\PF', 'ProgramFiles(x86)': 'C:\\PF86', LOCALAPPDATA: 'C:\\L' };
  const solo = (nombre: string) => (ruta: string) => ruta.endsWith(nombre);
  assert.deepEqual(navegadorPrivado('win32', env, solo('chrome.exe'))?.slice(1), ['--incognito']);
  assert.deepEqual(navegadorPrivado('win32', env, solo('msedge.exe'))?.slice(1), ['--inprivate']);
  assert.equal(navegadorPrivado('win32', env, () => false), null);
});
