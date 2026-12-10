import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import { clavesDeConfiguracion, puntosDelTexto, revisarPlan, sinClaves } from '../ui/servidor/revision';
import { iniciarServidor } from '../ui/servidor/servidor';
import { excelDePrueba } from './excelDePrueba';

const REQUERIMIENTO = 'R9997';
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'revision-'));
const falso = path.join(carpeta, 'claude.js');
process.env.RUNLY_GASTO = path.join(carpeta, 'gasto.json');

const limpiar = (): void => fs.rmSync(path.resolve('planillas', REQUERIMIENTO), { recursive: true, force: true });

before(async () => {
  limpiar();
  fs.writeFileSync(falso, `console.log(JSON.stringify({ result: 'Esto falta: [{"titulo":"Falta un usuario sin reservas","detalle":"Agrega sus credenciales","casos":["CP001","CP999"]}]', total_cost_usd: 0.002, usage: { input_tokens: 900, output_tokens: 100 } }));`);
  const servidor = await iniciarServidor(0);
  const excel = excelDePrueba([['ID', 'Nombre', 'Pasos', 'Resultado esperado'], ['CP001', 'Reservar una sala', '1. Ingresar', 'Reserva creada'], ['CP002', 'Cancelar', '', '']]);
  await fetch(`http://127.0.0.1:${servidor.puerto}/api/requerimientos/subir`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': 'R9997.xlsx' }, body: new Uint8Array(excel) });
  await servidor.cerrar();
});

after(() => {
  limpiar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('la revisión junta lo que se ve gratis con lo que encuentra Claude', async () => {
  const revision = await revisarPlan(REQUERIMIENTO, [process.execPath, falso], async () => ({ ok: false, mensaje: 'SIN CONEXIÓN: no se encontró el servidor' }));

  assert.deepEqual(revision.puntos.map((punto) => [punto.nivel, punto.titulo, punto.casos]).filter(([, titulo]) => !String(titulo).startsWith('Claves')), [
    ['falta', 'La URL no carga', undefined],
    ['falta', 'Casos sin pasos en el Excel', ['CP002']],
    ['aviso', 'Casos sin resultado esperado', ['CP002']],
    ['aviso', 'Falta un usuario sin reservas', ['CP001']],
  ]);
  assert.equal(revision.tokens, 1000);
  assert.equal(revision.costo, 0.002);
});

test('de la configuración solo salen los nombres de las claves, y las claves del Excel se ocultan', () => {
  fs.mkdirSync(path.join(carpeta, 'src', 'resources'), { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'src', 'resources', 'config.local.properties'), 'qa.usuario=alguien\nqa.clave=\n');

  assert.deepEqual(clavesDeConfiguracion(carpeta), { nombres: ['qa.clave', 'qa.usuario'], vacias: ['qa.clave'] });
  assert.equal(sinClaves('Usuario: 11111111-1 Clave: secreta123'), 'Usuario: 11111111-1 Clave: (viene en el Excel)');
});

test('una respuesta sin lista se informa como error', () => {
  assert.throws(() => puntosDelTexto('No sé', []), /revisión legible/);
  assert.deepEqual(puntosDelTexto('[]', []), []);
});
