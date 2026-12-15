import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import * as http from 'node:http';
import { ARCHIVO_EVENTOS, detener, ejecutar, esperarFin } from '../ui/servidor/ejecucion';
import { iniciarServidor } from '../ui/servidor/servidor';
import { excelDePrueba } from './excelDePrueba';

const REQUERIMIENTO = 'R9999';
let servidor: Awaited<ReturnType<typeof iniciarServidor>>;

function limpiar(): void {
  fs.rmSync(path.resolve('planillas', REQUERIMIENTO), { recursive: true, force: true });
  fs.rmSync(path.resolve('planillas', 'R9998'), { recursive: true, force: true });
  fs.rmSync(path.resolve('src', 'features', REQUERIMIENTO), { recursive: true, force: true });
  fs.rmSync(path.resolve('src', 'features', 'carga'), { recursive: true, force: true });
  try { fs.rmdirSync(path.resolve('src', 'features')); } catch { /* sigue con contenido */ }
}

async function pedir(metodo: string, ruta: string, cuerpo?: unknown, encabezados: Record<string, string> = {}): Promise<{ estado: number; datos: any }> {
  const esBinario = Buffer.isBuffer(cuerpo);
  const respuesta = await fetch(`http://127.0.0.1:${servidor.puerto}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': esBinario ? 'application/octet-stream' : 'application/json', ...encabezados },
    body: cuerpo === undefined ? undefined : esBinario ? new Uint8Array(cuerpo as Buffer) : JSON.stringify(cuerpo),
  });
  return { estado: respuesta.status, datos: await respuesta.json() };
}

const EXCEL = excelDePrueba([
  ['Plan de pruebas'],
  ['ID', 'Nombre', 'Pasos', 'Resultado esperado'],
  ['CP001', 'Cargar nómina', '1. Ingresar al portal\n2. Cargar el archivo', 'Carga exitosa'],
  ['CP002', 'Validar formato', '', ''],
]);

before(async () => {
  limpiar();
  servidor = await iniciarServidor(0);
});

after(async () => {
  await servidor.cerrar();
  limpiar();
});

test('un Excel sin código en el nombre se sube igual, con el nombre del archivo', async () => {
  const { estado, datos } = await pedir('POST', '/api/requerimientos/subir', EXCEL, { 'x-nombre-archivo': 'plan-universal-api.xlsx' });
  assert.equal(estado, 200);
  assert.equal(datos.requerimiento, 'plan-universal-api');
  fs.rmSync(path.resolve('planillas', 'plan-universal-api'), { recursive: true, force: true });
});

test('subir algo que no es Excel se rechaza', async () => {
  const { estado } = await pedir('POST', '/api/requerimientos/subir', Buffer.from('hola'), { 'x-nombre-archivo': 'R9999.txt' });
  assert.equal(estado, 400);
});

test('un Excel dañado o vacío se rechaza sin guardarse', async () => {
  for (const cuerpo of [Buffer.from('esto no es un excel'), Buffer.alloc(0)]) {
    const { estado } = await pedir('POST', '/api/requerimientos/subir', cuerpo, { 'x-nombre-archivo': 'R9998.xlsx' });
    assert.equal(estado, 400);
  }
  assert.ok(!fs.existsSync(path.resolve('planillas', 'R9998', 'R9998.xlsx')));
});

test('un Excel subido crea el requerimiento y sus casos', async () => {
  const subida = await pedir('POST', '/api/requerimientos/subir', EXCEL,
    { 'x-nombre-archivo': encodeURIComponent('R9999_Prueba nómina.xlsx') });
  assert.equal(subida.estado, 200);
  assert.equal(subida.datos.requerimiento, REQUERIMIENTO);
  assert.deepEqual(subida.datos.columnas, { id: 'A', nombre: 'B', pasos: 'C', esperado: 'D' });
  assert.ok(fs.existsSync(path.resolve('planillas', REQUERIMIENTO, 'R9999_Prueba nómina.xlsx')));

  const lista = await pedir('GET', '/api/requerimientos');
  const requerimiento = lista.datos.requerimientos.find((item: { nombre: string }) => item.nombre === REQUERIMIENTO);
  assert.equal(requerimiento.total, 2);
  assert.equal(requerimiento.estados['sin escenario'], 2);

  const casos = await pedir('GET', `/api/requerimientos/${REQUERIMIENTO}/casos`);
  assert.deepEqual(casos.datos.casos.map((caso: { id: string; estado: string }) => [caso.id, caso.estado]),
    [['CP001', 'sin escenario'], ['CP002', 'sin escenario']]);
});

test('un borrador guardado deja el caso por automatizar', async () => {
  const borrador = await pedir('POST', '/api/features/borrador', { requerimiento: REQUERIMIENTO, modulo: 'carga', caso: 'CP001' });
  assert.equal(borrador.estado, 200);
  assert.equal(borrador.datos.ruta, 'src/features/carga/CP001/CP001.feature');
  assert.equal(borrador.datos.existe, false);

  const guardado = await pedir('PUT', `/api/features?ruta=${encodeURIComponent(borrador.datos.ruta)}`, { texto: borrador.datos.texto });
  assert.equal(guardado.estado, 200);

  const casos = await pedir('GET', `/api/requerimientos/${REQUERIMIENTO}/casos`);
  const caso = casos.datos.casos.find((item: { id: string }) => item.id === 'CP001');
  assert.equal(caso.estado, 'falta automatizar');
  assert.deepEqual(casos.datos.modulos, ['carga']);
});

test('crear todos los escenarios solo crea los casos que no tienen uno', async () => {
  const todos = await pedir('POST', `/api/requerimientos/${REQUERIMIENTO}/escenarios`, { modulo: 'carga' });
  assert.equal(todos.estado, 200);
  assert.deepEqual(todos.datos.creados, ['CP002']);
  const otraVez = await pedir('POST', `/api/requerimientos/${REQUERIMIENTO}/escenarios`, { modulo: 'carga' });
  assert.deepEqual(otraVez.datos.creados, []);
  const casos = await pedir('GET', `/api/requerimientos/${REQUERIMIENTO}/casos`);
  assert.ok(casos.datos.casos.every((caso: { estado: string }) => caso.estado !== 'sin escenario'));
});

test('la URL del sistema se guarda en la configuración', async () => {
  const propiedades = path.resolve('src', 'resources', 'config.properties');
  const existia = fs.existsSync(propiedades);
  const original = existia ? fs.readFileSync(propiedades, 'utf-8') : 'app.url=https://example.com/login\n';
  fs.mkdirSync(path.dirname(propiedades), { recursive: true });
  fs.writeFileSync(propiedades, original);
  try {
    assert.equal((await pedir('PUT', '/api/url-del-sistema', { url: 'ftp://x' })).estado, 400);
    const guardada = await pedir('PUT', '/api/url-del-sistema', { url: 'http://10.1.1.1/app/login.jsf' });
    assert.equal(guardada.estado, 200);
    assert.ok(fs.readFileSync(propiedades, 'utf-8').split(/\r?\n/).includes('app.url=http://10.1.1.1/app/login.jsf'));
  } finally {
    if (existia) fs.writeFileSync(propiedades, original);
    else fs.rmSync(path.resolve('src', 'resources'), { recursive: true, force: true });
  }
});

test('no se guardan features fuera de src/features ni con otra extensión', async () => {
  assert.equal((await pedir('PUT', `/api/features?ruta=${encodeURIComponent('planillas/x.feature')}`, { texto: 'x' })).estado, 400);
  assert.equal((await pedir('PUT', `/api/features?ruta=${encodeURIComponent('src/features/R9999/a.ts')}`, { texto: 'x' })).estado, 400);
});

test('un feature se abre en el editor por pasos', async () => {
  const ruta = 'src/features/R9999/editor/editor.feature';
  fs.mkdirSync(path.dirname(path.resolve(ruta)), { recursive: true });
  fs.writeFileSync(path.resolve(ruta), 'Feature: Editor\n\n  Scenario: Abrir\n    Given abro la página\n    When escribo un dato\n    Then veo el resultado\n');
  try {
    const { estado, datos } = await pedir('GET', `/api/features?ruta=${encodeURIComponent(ruta)}`);
    assert.equal(estado, 200);
    assert.equal(datos.feature.escenarios[0].pasos.length, 3);
  } finally {
    fs.rmSync(path.resolve('src/features/R9999'), { recursive: true, force: true });
  }
});

test('las columnas elegidas se guardan', async () => {
  const { estado } = await pedir('PUT', `/api/requerimientos/${REQUERIMIENTO}/columnas`, { id: 'A', nombre: 'C' });
  assert.equal(estado, 200);
  const casos = await pedir('GET', `/api/requerimientos/${REQUERIMIENTO}/casos`);
  assert.equal(casos.datos.casos[0].nombre, '1. Ingresar al portal\n2. Cargar el archivo');
});

test('las evidencias se listan con su ruta para abrirlas', async () => {
  const { estado, datos } = await pedir('GET', '/api/evidencias');
  assert.equal(estado, 200);
  assert.ok(Array.isArray(datos.pdfs));
  assert.equal(typeof datos.allure, 'boolean');
  for (const pdf of datos.pdfs) assert.match(pdf.ruta, /^target\/evidencias-pdf\/.+\.pdf$/);
});

test('un escenario editado por pasos se escribe y se marca lo que falta automatizar', async () => {
  const feature = {
    nombre: 'x', descripcion: '', tags: [],
    escenarios: [{ nombre: 'y', tags: ['@CP1'], tipo: 'Scenario', pasos: [
      { palabra: 'Given', texto: 'Ingreso al portal' }, { palabra: 'Then', texto: 'Algo nuevo' },
    ] }],
  };
  const { estado, datos } = await pedir('POST', '/api/features/analizar', { feature });
  assert.equal(estado, 200);
  assert.match(datos.texto, /Given Ingreso al portal\n    Then  Algo nuevo\n$/);
  assert.deepEqual(datos.pasosSinDefinir, ['Ingreso al portal', 'Algo nuevo']);
});

function pedirCrudo(ruta: string, encabezados: Record<string, string>, metodo = 'GET'): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const pedido = http.request({ host: '127.0.0.1', port: servidor.puerto, path: ruta, method: metodo, headers: encabezados }, (respuesta) => {
      respuesta.resume();
      resolver(respuesta.statusCode ?? 0);
    });
    pedido.on('error', rechazar);
    pedido.end(metodo === 'GET' ? undefined : '{}');
  });
}

test('una página de otro sitio no puede usar la API', async () => {
  assert.equal((await pedir('POST', '/api/ejecutar', { tags: '@x' }, { Origin: 'https://otro-sitio.com' })).estado, 403);
  assert.equal(await pedirCrudo('/api/requerimientos', { Host: 'atacante.com:4321' }), 403);
  assert.equal(await pedirCrudo('/target/runly/plan/R1.txt', {}), 404);
});

test('una URL mal codificada responde 400 y el servidor sigue atendiendo', async () => {
  assert.equal((await pedir('GET', '/api/requerimientos/%E0%A4/casos')).estado, 400);
  assert.equal((await pedir('GET', '/api/salud')).estado, 200);
});

test('crear un feature que ya existe no lo pisa', async () => {
  const ruta = `src/features/${REQUERIMIENTO}/general/existente.feature`;
  await pedir('PUT', `/api/features?ruta=${encodeURIComponent(ruta)}`, { texto: 'Feature: original\n' });
  const respuesta = await pedir('PUT', `/api/features?ruta=${encodeURIComponent(ruta)}`, { texto: 'Feature: nuevo\n', crear: true });
  assert.equal(respuesta.estado, 409);
  assert.equal(fs.readFileSync(path.resolve(ruta), 'utf-8'), 'Feature: original\n');
});

test('pedir otra ejecución mientras hay una en curso no borra sus eventos', async () => {
  fs.mkdirSync(path.dirname(ARCHIVO_EVENTOS), { recursive: true });
  const respaldo = fs.existsSync(ARCHIVO_EVENTOS) ? fs.readFileSync(ARCHIVO_EVENTOS) : null;
  fs.writeFileSync(ARCHIVO_EVENTOS, '{"tipo":"inicio","total":1}\n');
  ejecutar([], [process.execPath, '-e', 'setTimeout(() => {}, 3000)']);
  try {
    assert.equal((await pedir('POST', '/api/ejecutar', { tags: '@x' })).estado, 409);
    assert.equal(fs.readFileSync(ARCHIVO_EVENTOS, 'utf-8'), '{"tipo":"inicio","total":1}\n');
  } finally {
    detener();
    await esperarFin();
    if (respaldo) fs.writeFileSync(ARCHIVO_EVENTOS, respaldo);
    else fs.rmSync(ARCHIVO_EVENTOS, { force: true });
  }
});

test('el PDF de un ejemplo de esquema lleva el nombre del esquema y del ejemplo', async () => {
  const { nombreDelPdf } = await import('../ui/web/nombres.js');
  assert.equal(nombreDelPdf('Cargar: archivo', 'Example #2'), 'Cargar_ archivo - Example #2');
  assert.equal(nombreDelPdf('Iniciar sesión'), 'Iniciar sesión');
});

test('un esquema guardado enlaza al PDF del feature completo', async () => {
  const { rutaDelPdf } = await import('../ui/web/nombres.js');
  assert.equal(rutaDelPdf({ rutaFeature: 'R1/carga/cargar.feature', titulo: 'Cargar', esquema: true }), 'target/evidencias-pdf/R1/carga/cargar.feature/cargar.feature - feature completo.pdf');
  assert.equal(rutaDelPdf({ rutaFeature: 'R1/carga/cargar.feature', titulo: 'Cargar', ejemplo: 'Example #1' }), 'target/evidencias-pdf/R1/carga/cargar.feature/Cargar - Example #1.pdf');
  assert.equal(rutaDelPdf({ rutaFeature: 'login/login.feature', titulo: 'Iniciar sesión' }), 'target/evidencias-pdf/login/login.feature/Iniciar sesión.pdf');
});

test('un plan no toma como suyas las pruebas de otro plan con los mismos IDs', async () => {
  fs.rmSync(path.resolve('src', 'features', 'carga'), { recursive: true, force: true });
  const feature = path.resolve('src', 'features', REQUERIMIENTO, 'general', 'ajena.feature');
  fs.mkdirSync(path.dirname(feature), { recursive: true });
  fs.writeFileSync(feature, `Feature: Ajena\n\n  @CP001 @${REQUERIMIENTO}\n  Scenario: Ajena\n    Given algo\n`);
  await pedir('POST', '/api/requerimientos/subir', EXCEL, { 'x-nombre-archivo': 'R9998.xlsx' });
  const propio = await pedir('GET', `/api/requerimientos/${REQUERIMIENTO}/casos`);
  const otro = await pedir('GET', '/api/requerimientos/R9998/casos');
  assert.equal(propio.datos.casos[0].escenarios.length, 1);
  assert.equal(otro.datos.casos[0].escenarios.length, 0);
});
