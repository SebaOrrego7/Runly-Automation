import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import { automatizar, estadoDeAutomatizacion, indicar, narrar, pasoFallido, pasosDelEscenario, pausar, preguntaDelTexto, responder } from '../ui/servidor/automatizacion';
import { leerHilo, reiniciarHilo } from '../ui/servidor/hilos';
import { excelDePrueba } from './excelDePrueba';

process.env.RUNLY_GASTO = `${process.env.TEMP ?? '/tmp'}/runly-gasto-pruebas.json`;

const REQUERIMIENTO = 'R9997';
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'automatizar-'));
const claudeFalso = path.join(temporal, 'claude.js');
const pruebasFalsas = path.join(temporal, 'pruebas.js');
const registro = path.join(temporal, 'llamadas.txt');
const conexionOk = async (): Promise<{ ok: boolean; mensaje: string }> => ({ ok: true, mensaje: '' });

function limpiar(): void {
  fs.rmSync(path.resolve('planillas', REQUERIMIENTO), { recursive: true, force: true });
  fs.rmSync(path.resolve('src', 'features', REQUERIMIENTO), { recursive: true, force: true });
  if (estadoDeAutomatizacion()?.requerimiento === REQUERIMIENTO) fs.rmSync(path.resolve('target', 'ui', 'automatizacion.json'), { force: true });
}

before(() => {
  limpiar();
  const carpeta = path.resolve('planillas', REQUERIMIENTO);
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'casos.xlsx'), excelDePrueba([
    ['ID', 'Nombre', 'Pasos', 'Resultado esperado'],
    ['CP001', 'Pasa a la primera', '1. Entrar', 'Ve el inicio'],
    ['CP002', 'Pasa al corregir', '1. Entrar', 'Ve el inicio'],
    ['CP003', 'Nunca pasa', '1. Entrar', 'Ve el inicio'],
    ['CP004', 'Necesita ayuda', '1. Entrar', 'Ve el inicio'],
    ['CP005', 'Ya automatizado', '1. Entrar', 'Ve el inicio'],
  ]));
  const features = path.resolve('src', 'features', REQUERIMIENTO, 'inicio');
  fs.mkdirSync(features, { recursive: true });
  fs.writeFileSync(path.join(features, 'ya.feature'), 'Feature: Ya hecho\n\n  @CP005 @inicio @R9997\n  Scenario: Ya automatizado\n');
  fs.writeFileSync(claudeFalso, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  const tipo = entrada.includes('La prueba del caso') ? 'corregir' : entrada.includes('Respuesta del usuario') ? 'responder' : 'escribir';
  const reanuda = process.argv.includes('--resume') ? ' ↺' : '';
  const modelo = process.argv[process.argv.indexOf('--model') + 1];
  const caso = (entrada.match(/CP\\d+/) || ['?'])[0];
  fs.appendFileSync(${JSON.stringify(registro)}, tipo + ' ' + caso + ' ' + modelo + reanuda + '\\n');
  fs.writeFileSync(${JSON.stringify(registro + '.argv.')} + tipo, process.argv.join(' ') + ' cache5m=' + process.env.FORCE_PROMPT_CACHING_5M);
  fs.writeFileSync(${JSON.stringify(registro + '.')} + tipo, entrada);
  const sesion = reanuda ? process.argv[process.argv.indexOf('--resume') + 1] : 'sesion-' + caso;
  const llamadasDeLaSesion = ${JSON.stringify(registro + '.')} + sesion;
  fs.appendFileSync(llamadasDeLaSesion, '1');
  const acumulado = fs.readFileSync(llamadasDeLaSesion, 'utf8').length * 0.01;
  console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: sesion }));
  console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'src/pages/R/inicio/InicioPage.ts', content: 'linea 1\\nlinea 2' } }] } }));
  const pregunta = tipo === 'escribir' && entrada.includes('CP004');
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: acumulado, session_id: sesion,
    result: pregunta ? 'Revisé la pantalla.\\nPREGUNTA: Caso CP004, paso 1: no encuentro el botón "Nuevo". ¿Cambió de nombre?' : 'Listo',
    usage: { input_tokens: 10, output_tokens: 5 } }));
});`);
  fs.writeFileSync(pruebasFalsas, `
const fs = require('fs');
const etiqueta = process.argv[process.argv.indexOf('--tags') + 1];
const llamadas = fs.readFileSync(${JSON.stringify(registro)}, 'utf8');
const pasa = etiqueta === '@CP001' || etiqueta === '@CP005' || etiqueta === '@CP004' || (etiqueta === '@CP002' && llamadas.includes('corregir CP002'));
console.log(pasa ? '1 passed' : 'Error: no se encontró el botón Entrar');
process.exit(pasa ? 0 : 1);`);
});

after(() => {
  limpiar();
  fs.rmSync(temporal, { recursive: true, force: true });
});

test('narra en palabras simples lo que hace el asistente', () => {
  assert.equal(narrar({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'src/pages/R1/inicio/InicioPage.ts' } }] } }), 'Escribiendo InicioPage.ts');
  assert.equal(narrar({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__runly__recorrer', input: { pasos: [{ accion: 'ver' }] } }] } }), 'Recorriendo el sistema');
  assert.equal(narrar({ type: 'system', subtype: 'init' }), null);
});

test('reconoce la pregunta al final de la respuesta', () => {
  assert.equal(preguntaDelTexto('Revisé todo.\n**PREGUNTA:** ¿El botón se llama Crear?'), '¿El botón se llama Crear?');
  assert.equal(preguntaDelTexto('Listo, todo pasa.'), null);
});

test('encuentra el número del paso Gherkin que falló y su captura', () => {
  const eventos = [
    { tipo: 'paso', estado: 'inicio', idPaso: 'a', titulo: 'Given entro' },
    { tipo: 'paso', estado: 'inicio', idPaso: 'a1', padre: 'a', titulo: 'escribo el usuario' },
    { tipo: 'paso', estado: 'fin', idPaso: 'a1', resultado: 'passed', captura: 'capturas/a1.jpg' },
    { tipo: 'paso', estado: 'fin', idPaso: 'a', resultado: 'passed' },
    { tipo: 'paso', estado: 'inicio', idPaso: 'b', titulo: 'When pulso Nuevo' },
    { tipo: 'paso', estado: 'inicio', idPaso: 'c', padre: 'b', titulo: 'click' },
    { tipo: 'paso', estado: 'fin', idPaso: 'c', resultado: 'failed', titulo: 'click' },
    { tipo: 'paso', estado: 'fin', idPaso: 'b', resultado: 'failed', titulo: 'When pulso Nuevo', captura: 'capturas/b.jpg' },
  ].map((evento) => JSON.stringify(evento)).join('\n');
  assert.deepEqual(pasoFallido(eventos), { numero: 2, titulo: 'When pulso Nuevo', captura: 'capturas/b.jpg' });
  assert.deepEqual(pasosDelEscenario(eventos), [
    { numero: 1, titulo: 'Given entro', resultado: 'passed', captura: 'capturas/a1.jpg' },
    { numero: 2, titulo: 'When pulso Nuevo', resultado: 'failed', captura: 'capturas/b.jpg' },
  ]);
});

test('escribe juntos los casos nuevos, no reescribe lo que ya funciona, corrige con un modelo mejor, pregunta por el caso que no puede y suma el gasto', async () => {
  const trabajo = automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    alFallar: 'seguir',
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pruebasFalsas],
    comprobarConexion: conexionOk,
  });
  for (let espera = 0; espera < 200; espera++) {
    const caso = estadoDeAutomatizacion()?.casos.find((item) => item.id === 'CP004');
    if (caso?.estado === 'esperando') break;
    await new Promise((resolver) => setTimeout(resolver, 50));
  }
  const esperando = estadoDeAutomatizacion()?.casos.find((item) => item.id === 'CP004');
  assert.equal(esperando?.estado, 'esperando');
  assert.match(esperando?.pregunta?.texto ?? '', /no encuentro el botón "Nuevo"/);
  assert.equal(esperando?.pregunta?.pasosExcel, '1. Entrar');
  await new Promise((resolver) => setTimeout(resolver, 300));
  assert.equal(estadoDeAutomatizacion()?.casos.find((item) => item.id === 'CP005')?.estado, 'pendiente');
  responder('CP004', 'Ahora se llama Crear');
  assert.notEqual(estadoDeAutomatizacion()?.casos.find((item) => item.id === 'CP004')?.estado, 'esperando');
  const estado = await trabajo;
  assert.equal(estado.enCurso, false);
  assert.deepEqual(estado.casos.map((caso) => [caso.id, caso.estado]), [
    ['CP001', 'listo'], ['CP002', 'listo'], ['CP003', 'fallo'], ['CP004', 'listo'], ['CP005', 'listo'],
  ]);
  assert.equal(estado.casos[4].intentos, 0);
  assert.deepEqual(estado.casos.slice(0, 4).map((caso) => caso.intentos > 0 && Boolean(caso.modelo)), [true, true, true, true]);
  assert.match(estado.casos[2].motivo ?? '', /no se encontró el botón Entrar/);
  assert.ok(Math.abs(estado.costo - 0.05) < 1e-9 && estado.tokens > 0, `costo ${estado.costo}`);
  assert.deepEqual(estado.archivos, [{ ruta: 'src/pages/R/inicio/InicioPage.ts', caso: 'CP003', lineas: 10 }]);
  const llamadas = fs.readFileSync(registro, 'utf8').trim().split('\n');
  assert.deepEqual(llamadas, [
    'escribir CP001 sonnet',
    'responder CP004 sonnet ↺',
    'corregir CP002 sonnet',
    'corregir CP003 sonnet', 'corregir CP003 opus ↺',
  ]);
  const escrito = fs.readFileSync(`${registro}.escribir`, 'utf8');
  assert.doesNotMatch(escrito, /npx bddgen|browser_/);
  assert.match(escrito, /herramienta recorrer/);
  assert.match(escrito, /async click\(/);
  const lote = fs.readFileSync(`${registro}.escribir`, 'utf8');
  assert.deepEqual([...new Set(lote.match(/### CP\d+/g))], ['### CP001', '### CP002', '### CP003', '### CP004']);
});

test('si el sistema no responde pausa, y al seguir vuelve a probar sin pedirle a Claude que reescriba', async () => {
  fs.writeFileSync(registro, '');
  const sinVpn = path.join(temporal, 'sin-vpn.js');
  const marca = path.join(temporal, 'ya-cayo');
  fs.writeFileSync(sinVpn, `
const fs = require('fs');
if (!fs.existsSync(${JSON.stringify(marca)})) {
  fs.writeFileSync(${JSON.stringify(marca)}, '1');
  console.log('Error: page.goto: net::ERR_NAME_NOT_RESOLVED at https://qa.ejemplo.cl');
  process.exit(1);
}
console.log('1 passed');`);
  const trabajo = automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP001'],
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, sinVpn],
    comprobarConexion: conexionOk,
  });
  for (let espera = 0; espera < 200 && !estadoDeAutomatizacion()?.pausa; espera++) await new Promise((resolver) => setTimeout(resolver, 50));
  const pausada = estadoDeAutomatizacion();
  assert.match(pausada?.pausa ?? '', /VPN/);
  assert.equal(pausada?.casos[0].estado, 'pendiente');
  pausar(false);
  const estado = await trabajo;
  assert.equal(estado.casos[0].estado, 'listo');
  assert.equal(estado.pausa, undefined);
  assert.deepEqual(fs.readFileSync(registro, 'utf8').trim().split('\n'), ['escribir CP001 sonnet']);
});

test('revisa la conexión antes de empezar: sin VPN pausa sin gastar en Claude, y al seguir vuelve a revisar', async () => {
  fs.writeFileSync(registro, '');
  let revisiones = 0;
  const trabajo = automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP002'],
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pruebasFalsas],
    comprobarConexion: async () => (++revisiones === 1
      ? { ok: false, mensaje: 'SIN CONEXIÓN: No se encuentra la dirección. Conéctate a la VPN.\nURL: https://qa' }
      : { ok: true, mensaje: '' }),
  });
  for (let espera = 0; espera < 200 && !estadoDeAutomatizacion()?.pausa; espera++) await new Promise((resolver) => setTimeout(resolver, 20));
  assert.equal(estadoDeAutomatizacion()?.pausa, 'No se encuentra la dirección. Conéctate a la VPN.');
  assert.equal(fs.readFileSync(registro, 'utf8'), '');
  pausar(false);
  await trabajo;
  assert.equal(revisiones, 2);
  assert.notEqual(fs.readFileSync(registro, 'utf8'), '');
});

test('sin VPN reintenta sola la conexión y sigue cuando vuelve, sin apretar Seguir', async () => {
  fs.writeFileSync(registro, '');
  let revisiones = 0;
  const final = await automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP002'],
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pruebasFalsas],
    reintentoConexion: 50,
    comprobarConexion: async () => (++revisiones < 3
      ? { ok: false, mensaje: 'SIN CONEXIÓN: Sin conexión. Revisa tu internet o la VPN.' }
      : { ok: true, mensaje: '' }),
  });
  assert.equal(revisiones, 3);
  assert.equal(final.pausa, undefined);
  assert.notEqual(fs.readFileSync(registro, 'utf8'), '');
});

test('si un caso falla pausa antes de seguir con los demás, y "seguir sin pausar" ya no vuelve a pausar', async () => {
  fs.writeFileSync(registro, '');
  const trabajo = automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP003', 'CP005'],
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pruebasFalsas],
    comprobarConexion: conexionOk,
  });
  for (let espera = 0; espera < 1500 && !estadoDeAutomatizacion()?.pausa; espera++) await new Promise((resolver) => setTimeout(resolver, 20));
  assert.match(estadoDeAutomatizacion()?.pausa ?? '', /CP003 falló/);
  assert.equal(estadoDeAutomatizacion()?.casos.find((caso) => caso.id === 'CP005')?.estado, 'pendiente');
  pausar(false, 'seguir');
  const final = await trabajo;
  assert.deepEqual(final.casos.map((caso) => [caso.id, caso.estado]), [['CP003', 'fallo'], ['CP005', 'listo']]);
});

test('si el código no cumple las reglas, lo hace corregir antes de ejecutar la prueba', async () => {
  fs.writeFileSync(registro, '');
  const pagina = path.join('src', 'pages', REQUERIMIENTO, 'ReglasPage.ts');
  const conEspera = path.join(temporal, 'claude-espera.js');
  fs.writeFileSync(conEspera, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  const corrige = entrada.includes('No cumpliste las reglas');
  const texto = corrige ? 'export const listo = 1;' : 'await page.waitForTimeout(1000);';
  fs.appendFileSync(${JSON.stringify(registro)}, (corrige ? 'corregir regla' : entrada.includes('No usar XPath') ? 'escribir con reglas' : 'escribir') + '\\n');
  fs.mkdirSync(${JSON.stringify(path.dirname(pagina))}, { recursive: true });
  fs.writeFileSync(${JSON.stringify(pagina)}, texto);
  console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: ${JSON.stringify(pagina)}, content: texto } }] } }));
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Listo' }));
});`);
  const pruebas = path.join(temporal, 'pasa.js');
  fs.writeFileSync(pruebas, `require('fs').appendFileSync(${JSON.stringify(registro)}, 'ejecutar\\n'); console.log('1 passed');`);

  const estado = await automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP001'],
    comandoAsistente: [process.execPath, conEspera],
    comandoPruebas: [process.execPath, pruebas],
    comprobarConexion: conexionOk,
  });

  fs.rmSync(path.dirname(pagina), { recursive: true, force: true });
  const llamadas = fs.readFileSync(registro, 'utf8').trim().split('\n');
  assert.equal(estado.casos[0].estado, 'listo');
  assert.deepEqual(llamadas.slice(llamadas.indexOf('escribir con reglas')), ['escribir con reglas', 'corregir regla', 'ejecutar']);
});

test('al arreglar un caso que falló, Claude recibe la instrucción de la persona, solo puede usar archivos y el navegador, y vuelve a probar', async () => {
  const pedido = path.join(temporal, 'pedido.json');
  const claudeQueAnota = path.join(temporal, 'claude-arreglo.js');
  const pruebasQuePasan = path.join(temporal, 'pruebas-pasan.js');
  fs.writeFileSync(claudeQueAnota, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  fs.writeFileSync(${JSON.stringify(pedido)}, JSON.stringify({ entrada, herramientas: process.argv[process.argv.indexOf('--tools') + 1], navegador: process.argv[process.argv.indexOf('--mcp-config') + 1] }));
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Listo' }));
});`);
  fs.writeFileSync(pruebasQuePasan, "console.log('1 passed');");
  const final = await automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP005'],
    arreglo: 'Elimina el archivo que ya estaba cargado',
    comandoAsistente: [process.execPath, claudeQueAnota],
    comandoPruebas: [process.execPath, pruebasQuePasan],
    comprobarConexion: conexionOk,
  });
  const { entrada, herramientas, navegador } = JSON.parse(fs.readFileSync(pedido, 'utf8')) as { entrada: string; herramientas: string; navegador: string };
  assert.match(entrada, /Elimina el archivo que ya estaba cargado/);
  assert.match(entrada, /CP005/);
  assert.doesNotMatch(entrada, /^Automatiza el caso/);
  assert.equal(herramientas, 'Read,Edit,Write,Glob,Grep');
  assert.match(navegador, /explorar-mcp\.cjs/);
  assert.equal(final.casos[0].estado, 'listo');
});

test('cada comentario sobre un caso continúa la conversación anterior y queda el resultado de la prueba en el hilo', async () => {
  const claudeConHilo = path.join(temporal, 'claude-hilo.js');
  const pruebas = path.join(temporal, 'pruebas-hilo.js');
  const argumentos = path.join(temporal, 'argumentos-hilo.txt');
  fs.writeFileSync(claudeConHilo, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  fs.appendFileSync(${JSON.stringify(argumentos)}, process.argv.includes('--resume') ? 'reanuda ' + process.argv[process.argv.indexOf('--resume') + 1] + '\\n' : 'nueva\\n');
  console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sesion-hilo' }));
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, session_id: 'sesion-hilo', result: 'Leí el feature.\\n\\nCambié el nombre del botón.' }));
});`);
  fs.writeFileSync(pruebas, "console.log('1 passed');");
  const opciones = { requerimiento: REQUERIMIENTO, modulo: 'inicio', casos: ['CP005'], comandoAsistente: [process.execPath, claudeConHilo], comandoPruebas: [process.execPath, pruebas], comprobarConexion: conexionOk };
  reiniciarHilo(REQUERIMIENTO, 'CP005');
  try {
    await automatizar({ ...opciones, arreglo: 'El botón se llama Guardar' });
    await automatizar({ ...opciones, arreglo: 'Ahora también el título' });
    assert.deepEqual(fs.readFileSync(argumentos, 'utf8').trim().split('\n'), ['nueva', 'reanuda sesion-hilo']);
    const hilo = leerHilo(REQUERIMIENTO, 'CP005');
    assert.deepEqual(hilo.mensajes.map((mensaje) => mensaje.de), ['tú', 'claude', 'runly', 'tú', 'claude', 'runly']);
    assert.equal(hilo.mensajes[1].texto, 'Cambié el nombre del botón.');
    assert.equal(hilo.mensajes[2].resultado, 'pasó');
  } finally {
    reiniciarHilo(REQUERIMIENTO, 'CP005');
  }
});

test('una clave escrita en el Excel no llega a Claude ni queda en el feature', async () => {
  const plan = 'R9996';
  const recursos = path.resolve('src', 'resources');
  const habiaRecursos = fs.existsSync(recursos);
  const ignorados = fs.readFileSync(path.resolve('.gitignore'));
  const carpeta = path.resolve('planillas', plan);
  const features = path.resolve('src', 'features', plan);
  const recibido = path.join(temporal, 'recibido.txt');
  const espia = path.join(temporal, 'espia.js');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'casos.xlsx'), excelDePrueba([
    ['ID', 'Nombre', 'Pasos', 'Resultado esperado'],
    ['CP001', 'Ingresar', '1. Entrar con usuario: ana.demo clave: Demo.Secreta-77', 'Ve el inicio'],
  ]));
  fs.writeFileSync(espia, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  const planes = fs.existsSync('target/runly/plan/${plan}.txt') ? fs.readFileSync('target/runly/plan/${plan}.txt', 'utf8') : '';
  fs.appendFileSync(${JSON.stringify(recibido)}, entrada + planes);
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, session_id: 's', result: 'Listo', usage: {} }));
});`);
  try {
    await automatizar({ requerimiento: plan, modulo: 'inicio', alFallar: 'seguir', comandoAsistente: [process.execPath, espia], comandoPruebas: [process.execPath, '-e', 'console.log("1 passed")'], comprobarConexion: conexionOk });

    const texto = fs.readFileSync(recibido, 'utf-8');
    const escenario = fs.readdirSync(features, { recursive: true, encoding: 'utf-8' }).find((ruta) => ruta.endsWith('.feature'))!;
    assert.ok(!texto.includes('Demo.Secreta-77') && texto.includes('clave: qa.clave'));
    assert.ok(!fs.readFileSync(path.join(features, escenario), 'utf-8').includes('Demo.Secreta-77'));
    assert.match(fs.readFileSync(path.join(recursos, 'config.local.properties'), 'utf-8'), /^qa\.clave=Demo\.Secreta-77$/m);
  } finally {
    if (!habiaRecursos) fs.rmSync(recursos, { recursive: true, force: true });
    fs.writeFileSync(path.resolve('.gitignore'), ignorados);
    fs.rmSync(carpeta, { recursive: true, force: true });
    fs.rmSync(features, { recursive: true, force: true });
    fs.rmSync(path.resolve('target', 'ui', 'automatizacion.json'), { force: true });
  }
});

function claudeLento(nombre: string, seCuelga: boolean): { comando: string[]; llamadas: () => Array<{ sesion: string; entrada: string }> } {
  const archivo = path.join(temporal, `${nombre}.js`);
  const anotadas = path.join(temporal, `${nombre}.txt`);
  fs.writeFileSync(archivo, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  const reanuda = process.argv.indexOf('--resume');
  fs.appendFileSync(${JSON.stringify(anotadas)}, JSON.stringify({ sesion: reanuda > 0 ? process.argv[reanuda + 1] : '', entrada }) + '\\n');
  console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sesion-lenta' }));
  if (${seCuelga} && reanuda < 0) return setTimeout(() => {}, 60000);
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.01, session_id: 'sesion-lenta', result: 'Listo', usage: { input_tokens: 1, output_tokens: 1 } }));
});`);
  const llamadas = () => (fs.existsSync(anotadas) ? fs.readFileSync(anotadas, 'utf8').trim().split('\n').map((linea) => JSON.parse(linea)) : []);
  return { comando: [process.execPath, archivo], llamadas };
}

async function hasta(condicion: () => boolean): Promise<void> {
  for (let espera = 0; espera < 400 && !condicion(); espera++) await new Promise((resolver) => setTimeout(resolver, 50));
  assert.ok(condicion());
}

test('una indicación interrumpe a Claude al instante y retoma la misma conversación sin gastar un intento', async () => {
  fs.writeFileSync(registro, '');
  const claude = claudeLento('lento', true);
  const trabajo = automatizar({ requerimiento: REQUERIMIENTO, modulo: 'inicio', casos: ['CP001'], comandoAsistente: claude.comando, comandoPruebas: [process.execPath, pruebasFalsas], comprobarConexion: conexionOk });
  await hasta(() => claude.llamadas().length === 1);
  await new Promise((resolver) => setTimeout(resolver, 300));
  const antes = Date.now();
  const entorno = path.resolve('.env.runlyprueba');
  fs.writeFileSync(entorno, 'PRUEBA_CLAVE=Secreta.999\n');

  indicar('El botón es el de arriba');
  const estado = await trabajo.finally(() => fs.rmSync(entorno, { force: true }));

  assert.match(claude.llamadas()[1].entrada, /configuradas estas claves: PRUEBA_CLAVE/);
  assert.doesNotMatch(claude.llamadas()[1].entrada, /Secreta\.999/);

  assert.ok(Date.now() - antes < 20_000);
  assert.equal(claude.llamadas()[1].sesion, 'sesion-lenta');
  assert.match(claude.llamadas()[1].entrada, /interrumpió[\s\S]*Indicación del usuario: El botón es el de arriba/);
  assert.deepEqual([estado.casos[0].estado, estado.casos[0].intentos], ['listo', 1]);
});

test('una indicación mientras se prueba detiene la prueba y vuelve a Claude antes de darla por buena', async () => {
  const claude = claudeLento('rapido', false);
  const marca = path.join(temporal, 'prueba-colgada');
  const pruebasLentas = path.join(temporal, 'pruebas-lentas.js');
  fs.writeFileSync(pruebasLentas, `
const fs = require('fs');
if (!fs.existsSync(${JSON.stringify(marca)})) {
  fs.writeFileSync(${JSON.stringify(marca)}, '1');
  setTimeout(() => {}, 60000);
} else console.log('1 passed');`);
  const trabajo = automatizar({ requerimiento: REQUERIMIENTO, modulo: 'inicio', casos: ['CP001'], comandoAsistente: claude.comando, comandoPruebas: [process.execPath, pruebasLentas], comprobarConexion: conexionOk });
  await hasta(() => fs.existsSync(marca));

  indicar('Está entrando con el rol equivocado');
  const estado = await trabajo;

  assert.equal(claude.llamadas().length, 2);
  assert.match(claude.llamadas()[1].entrada, /Indicación del usuario: Está entrando con el rol equivocado/);
  assert.equal(estado.casos[0].estado, 'listo');
});

test('escribe con poco razonamiento y corrige con el normal', async () => {
  fs.writeFileSync(registro, '');
  await automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP003'],
    alFallar: 'seguir',
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pruebasFalsas],
    comprobarConexion: conexionOk,
  });
  assert.match(fs.readFileSync(`${registro}.argv.escribir`, 'utf8'), /--effort low/);
  assert.match(fs.readFileSync(`${registro}.argv.escribir`, 'utf8'), / cache5m=1$/);
  assert.doesNotMatch(fs.readFileSync(`${registro}.argv.corregir`, 'utf8'), /--effort/);
});

test('ejecuta de una vez los casos escritos juntos', async () => {
  fs.writeFileSync(registro, '');
  const ejecuciones = path.join(temporal, 'ejecuciones.log');
  const pasan = path.join(temporal, 'pasan.js');
  fs.writeFileSync(pasan, `require('fs').appendFileSync(${JSON.stringify(ejecuciones)}, process.argv[process.argv.indexOf('--tags') + 1] + '\\n'); console.log('passed');`);
  const estado = await automatizar({
    requerimiento: REQUERIMIENTO,
    modulo: 'inicio',
    casos: ['CP001', 'CP002', 'CP003'],
    comandoAsistente: [process.execPath, claudeFalso],
    comandoPruebas: [process.execPath, pasan],
    comprobarConexion: conexionOk,
  });
  assert.deepEqual(estado.casos.map((caso) => caso.estado), ['listo', 'listo', 'listo']);
  assert.deepEqual(fs.readFileSync(ejecuciones, 'utf8').trim().split('\n'), ['(@CP001) or (@CP002) or (@CP003)']);
});

