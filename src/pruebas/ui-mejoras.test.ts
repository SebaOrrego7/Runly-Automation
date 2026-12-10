import { modelosPara } from '../ui/servidor/automatizacion';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instruccionExistente, lineaDePrueba, sinPruebas } from '../ui/servidor/existente';
import { informeDelPlan, motivoCorto, partirPregunta, resumenDeCucumber } from '../ui/servidor/resultados';
import { archivosParaCorrer } from '../ui/servidor/ayudante';
import type { Perfil } from '../ui/servidor/perfil';

const PERFIL: Perfil = { tipo: 'existente', lenguaje: 'TypeScript', gherkin: false, pom: true, carpetaPruebas: 'tests', carpetaPaginas: '', ejemplo: '', comando: 'npx playwright test', url: '' };

test('al ejecutar un caso solo corre el de su plan', () => {
  assert.match(lineaDePrueba(PERFIL, 'CP001', process.cwd(), 'plan-a'), /--grep "\(\?=\.\*\\bCP001\\b\)\(\?=\.\*@plan-a\\b\)"/);
  const instruccion = instruccionExistente(PERFIL, { id: 'CP001', nombre: 'Entrar', pasos: '1. Entrar', esperado: '' }, 'plan-a').join('\n');
  assert.match(instruccion, /CP001.*@plan-a/);
  assert.match(instruccion, /No hay resultado esperado/);
});

test('una ejecución sin escenarios no cuenta como aprobada', () => {
  assert.equal(sinPruebas('\n0 scenarios\n0 steps\n'), true);
  assert.equal(sinPruebas('Error: No tests found'), true);
  assert.equal(sinPruebas('10 scenarios (10 passed)'), false);
});

test('saca el paso que falló y su captura del resultado de Cucumber', () => {
  const json = JSON.stringify([{ elements: [{ steps: [
    { keyword: 'Given ', name: 'Entro', result: { status: 'passed' } },
    { keyword: 'Then ', name: 'Veo el inicio', result: { status: 'failed', error_message: 'Error: no aparece\n    at x' } },
    { keyword: 'After', result: { status: 'passed' }, embeddings: [{ mime_type: 'image/png', data: Buffer.from('foto').toString('base64') }] },
  ] }] }]);
  const resumen = resumenDeCucumber(json);
  assert.equal(resumen.motivo, 'Then Veo el inicio: no aparece');
  assert.equal(resumen.imagen?.toString(), 'foto');
  assert.equal(resumenDeCucumber(JSON.stringify([{ elements: [{ steps: [{ keyword: 'When ', name: 'Pago', result: { status: 'pending' } }] }] }])).motivo, 'When Pago: paso pendiente de escribir');
  assert.equal(resumenDeCucumber('roto').motivo, '');
});

test('el informe del plan resume los casos sin ejecutar nada del texto', () => {
  const html = informeDelPlan('Plan <A>', [
    { id: 'CP001', nombre: 'Entrar', estado: 'pasó' },
    { id: 'CP002', nombre: '<script>x</script>', estado: 'falló', motivo: 'No aparece', captura: Buffer.from('foto') },
    { id: 'CP003', nombre: 'Salir', estado: 'sin escenario' },
  ]);
  assert.match(html, /Plan &lt;A&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /1 pasaron, 1 fallaron, 1 sin ejecutar/);
  assert.match(html, /data:image\/png;base64,Zm90bw==/);
});

test('solo se ejecuta desde la lista un caso que ya tiene prueba', () => {
  assert.throws(() => archivosParaCorrer(undefined), /todavía no tiene prueba/);
  assert.throws(() => archivosParaCorrer({ fecha: '', archivos: [] }), /todavía no tiene prueba/);
  assert.deepEqual(archivosParaCorrer({ fecha: '', archivos: ['src/features/a.feature'] }), ['src/features/a.feature']);
});

test('los errores se dicen en una frase', () => {
  assert.equal(motivoCorto("TimeoutError: locator.click: Timeout 30000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Ingresar' })"), 'No encontró «Ingresar» en la pantalla.');
  assert.equal(motivoCorto("Error: expect(locator).toBeVisible() failed\n\nLocator: getByText('Comprobante')"), 'No encontró «Comprobante» en la pantalla.');
  assert.equal(motivoCorto('Error: page.goto: net::ERR_NAME_NOT_RESOLVED at https://x'), 'El sistema no responde: revisa la VPN o la dirección.');
  assert.equal(motivoCorto('\u001b[31mError: Falta la clave portal.usuario\u001b[39m\n    at get (config.ts:1)'), 'Falta la clave portal.usuario');
  assert.ok(motivoCorto('x'.repeat(500)).length <= 140);
});

test('la pregunta de Claude se parte en frase corta y detalle', () => {
  assert.deepEqual(partirPregunta('CP001: faltan las credenciales. | Estoy en el ingreso y no hay usuario. ¿Cuál uso?'), { texto: 'CP001: faltan las credenciales.', detalle: 'Estoy en el ingreso y no hay usuario. ¿Cuál uso?' });
  assert.deepEqual(partirPregunta('¿Uso "Crear nómina"?'), { texto: '¿Uso "Crear nómina"?' });
  const larga = `CP001, paso 3: ${'no puedo seguir '.repeat(20)}`;
  const partida = partirPregunta(larga);
  assert.ok(partida.texto.length <= 140);
  assert.equal(partida.detalle, larga.trim());
});

test('empieza con Haiku solo en casos cortos y con resultado esperado', () => {
  assert.equal(modelosPara({ pasos: '1. Entrar\n2. Salir', esperado: 'Se ve el inicio' })[0], 'haiku');
  assert.equal(modelosPara({ pasos: '1. Entrar', esperado: '' })[0], 'sonnet');
  assert.equal(modelosPara({ pasos: Array(11).fill('Paso').join('\n'), esperado: 'Algo' })[0], 'sonnet');
});
