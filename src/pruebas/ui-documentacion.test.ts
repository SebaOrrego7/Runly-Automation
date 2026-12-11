import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { leerHoja } from './leerHoja';
import { entradasZip } from '../../plantilla/src/utilidades/xlsx';
import { word } from '../ui/servidor/archivosDeOficina';
import { zip } from '../ui/servidor/archivosDeOficina';
import { documentoWord } from '../ui/servidor/documentoWord';
import { documentoPropio, documentoRunly, excelDelPlan, formatoGuardado, guardarFormato, pasosEjecutados, plantillaSegura, quitarFormato, rellenar, pantallaFinal, type PlanDocumentado } from '../ui/servidor/documentacion';

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'documentacion-'));
process.env.RUNLY_DATOS = path.join(carpeta, 'datos');
process.env.RUNLY_GASTO = path.join(carpeta, 'gasto.json');
after(() => fs.rmSync(carpeta, { recursive: true, force: true }));

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';
const PLAN: PlanDocumentado = {
  requerimiento: 'R1', titulo: 'Plan <ejemplo>', fecha: 'hoy',
  casos: [{ id: 'CP001', nombre: 'Reservar', esperado: 'Reserva creada', resultado: 'Aprobado', fecha: 'hoy', motivo: '', pasos: [{ numero: 1, descripcion: 'Ingresar', resultado: 'Aprobado', captura: PIXEL }, { numero: 2, descripcion: 'Reservar', resultado: 'Aprobado', captura: '' }] }],
};

test('la plantilla propia se llena por caso y por paso, escapando los datos', () => {
  const html = documentoPropio('<style>b{}</style><h1>{{plan}}</h1><p>{{caso.id}} {{responsable}}</p><table>{{#pasos}}<tr><td>{{numero}}</td><td>{{descripcion}}</td><td>{{captura}}</td></tr>{{/pasos}}</table>', PLAN);

  assert.match(html, /<h1>Plan &lt;ejemplo&gt;<\/h1><p>CP001 <\/p>/);
  assert.equal(html.match(/<tr>/g)?.length, 2);
  assert.equal(html.match(/<img /g)?.length, 1);
});

test('de la plantilla se quitan scripts y direcciones externas', () => {
  const html = plantillaSegura('Aquí va:\n```html\n<div onclick="x()">{{id}}<script>alert(1)</script><img src="https://fuera.test/a.png"><style>@import "x.css";p{background:url(https://fuera.test/b)}</style></div>\n```');

  assert.doesNotMatch(html, /script|onclick|fuera\.test|@import|```/);
  assert.match(html, /\{\{id\}\}/);
  assert.throws(() => plantillaSegura('<p>sin marcas</p>'), /plantilla/);
});

test('el ejemplo se guarda solo como plantilla en el equipo y se puede quitar', async () => {
  const falso = path.join(carpeta, 'claude.js');
  fs.writeFileSync(falso, "console.log(JSON.stringify({ result: '<h1>{{id}}</h1>', total_cost_usd: 0.01 }));");

  await guardarFormato('ejemplo.md', Buffer.from('Evidencia'), [process.execPath, falso]);

  assert.equal(formatoGuardado()?.nombre, 'ejemplo.md');
  assert.deepEqual(fs.readdirSync(path.join(carpeta, 'datos', 'evidencia')).sort(), ['formato.json', 'plantilla.html']);
  quitarFormato();
  assert.equal(formatoGuardado(), null);
  await assert.rejects(guardarFormato('ejemplo.exe', Buffer.from(''), [process.execPath, falso]), /Sube un ejemplo/);
});

test('el Excel trae una fila por caso y el Word lleva las capturas como archivos', () => {
  const filas = leerHoja(excelDelPlan(PLAN));
  assert.deepEqual(filas[1].slice(0, 3), ['CP001', 'Reservar', 'Aprobado']);

  const documento = word(documentoPropio('<p>{{id}}</p>{{#pasos}}{{captura}}{{/pasos}}', PLAN)).toString('utf-8');
  assert.match(documento, /multipart\/related/);
  assert.match(documento, /Content-Location: file:\/\/\/C:\/runly\/imagen1\.png/);
});

test('los pasos y capturas salen del último resultado de Allure del caso', () => {
  const resultados = path.join(carpeta, 'target', 'otros', 'allure', 'resultados');
  fs.mkdirSync(resultados, { recursive: true });
  fs.writeFileSync(path.join(resultados, 'foto.png'), 'x');
  const escribir = (nombre: string, stop: number, status: string) => fs.writeFileSync(path.join(resultados, `${nombre}-result.json`), JSON.stringify({
    stop, labels: [{ name: 'tag', value: '@CP001' }],
    steps: [{ name: 'Given ingreso', status, steps: [{ name: 'captura', attachments: [{ type: 'image/png', source: 'foto.png' }] }] }],
  }));
  escribir('viejo', 1, 'failed');
  escribir('nuevo', 2, 'passed');

  const [paso] = pasosEjecutados('R1', carpeta).get('CP001')!;
  assert.equal(paso.resultado, 'Aprobado');
  assert.match(paso.captura, /^data:image\/png;base64,/);
});

test('el formato Runly resume todo y detalla solo lo ejecutado, sin palabras de Gherkin', () => {
  const html = documentoRunly({ ...PLAN, casos: [
    { ...PLAN.casos[0], resultado: 'Falló', motivo: 'No apareció el botón', pasos: [{ numero: 1, descripcion: 'Given ingreso al portal', resultado: 'Falló', captura: PIXEL }] },
    { ...PLAN.casos[0], id: 'CP002', nombre: 'Pendiente', resultado: 'Sin ejecutar' },
  ] });

  assert.match(html, /Ingreso al portal/);
  assert.doesNotMatch(html, /Given/);
  assert.match(html, /Qué falló<\/b><br>No apareció el botón/);
  assert.equal(html.match(/class="caso/g)?.length, 1);
  assert.match(html, /CP002/);
});

test('el Word es un docx con portada, resumen y las capturas dentro', () => {
  const entradas = entradasZip(documentoWord(PLAN));
  const cuerpo = entradas.get('word/document.xml')!().toString('utf-8');
  assert.match(cuerpo, /Plan &lt;ejemplo&gt;/);
  assert.match(cuerpo, /1 de 1 casos aprobados/);
  assert.ok(entradas.has('word/media/captura1.png'));
});

test('el informe dice el veredicto, el ambiente, los motivos y deja espacio para firmar', () => {
  const plan: PlanDocumentado = {
    ...PLAN,
    ambiente: [['Dirección', 'http://sistema.test/']],
    casos: [{ ...PLAN.casos[0], duracion: '3 s' }, { ...PLAN.casos[0], id: 'CP002', resultado: 'Falló', motivo: 'No se muestra <aviso>\ndetalle técnico' }, { ...PLAN.casos[0], id: 'CP003', resultado: 'Sin ejecutar' }],
  };

  const html = documentoRunly(plan);

  assert.match(html, /Con fallos/);
  assert.match(html, /1 de 3 casos aprobados \(33 %\)/);
  assert.match(html, /1 caso de 3 falló y 1 sin ejecutar/);
  assert.match(html, /http:\/\/sistema\.test\//);
  assert.match(html, /<small>No se muestra &lt;aviso&gt;<\/small>/);
  assert.match(html, /Revisado por/);
  assert.ok(documentoWord(plan).length > 1000);
});

test('la plantilla propia muestra la captura aunque la marca venga dentro de una imagen', () => {
  const caso = { ...PLAN.casos[0], pasos: [{ numero: 1, descripcion: 'Given Abro la página', resultado: 'Aprobado', captura: 'data:image/png;base64,AAA' }] };

  const html = rellenar('{{#pasos}}<p>{{descripcion}}</p><div><img src="{{captura}}" alt="captura"></div><div>{{ captura }}</div>{{/pasos}}', PLAN, caso);

  assert.equal(html.match(/<img src="data:image\/png;base64,AAA"/g)?.length, 2);
  assert.doesNotMatch(html, /alt="captura"|src="<img/);
  assert.match(html, /<p>Abro la página<\/p>/);
});

test('de un proyecto existente toma la última pantalla de la traza, solo si es de ese plan', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'traza-'));
  const carpeta = path.join(raiz, 'target', 'runly', 'resultados', 'CP001', 'ingresar-CP001-R902');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'trace.zip'), zip({ 'screencast/page@a-200.jpeg': Buffer.from('ultima'), 'screencast/page@a-100.jpeg': Buffer.from('primera') }));

  assert.equal(pantallaFinal(raiz, 'R902', 'CP001'), `data:image/jpeg;base64,${Buffer.from('ultima').toString('base64')}`);
  assert.equal(pantallaFinal(raiz, 'R901', 'CP001'), '');
  assert.equal(pantallaFinal(raiz, 'R902', 'CP002'), '');
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('un escenario con ejemplos deja la evidencia de todos, y al repetirlo no arrastra los anteriores', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ejemplos-'));
  const resultados = path.join(carpeta, 'target', 'otros', 'allure', 'resultados');
  const escribir = (nombre: string, start: number, status: string, titulo: string) => fs.writeFileSync(path.join(resultados, `${nombre}-result.json`), JSON.stringify({
    start, stop: start + 1, historyId: nombre, fullName: `src/a.feature.spec.js › A › ${titulo}`, labels: [{ name: 'tag', value: '@CP001' }, { name: 'tag', value: '@R1' }],
    steps: [{ name: `Escribo ${titulo}`, status }],
  }));
  fs.mkdirSync(resultados, { recursive: true });
  escribir('dos', 20, 'passed', 'Example #2');
  escribir('uno', 10, 'failed', 'Example #1');

  assert.deepEqual(pasosEjecutados('R1', carpeta).get('CP001')!.map((paso) => [paso.numero, paso.descripcion, paso.resultado]), [
    [1, 'Ejemplo 1: Escribo Example #1', 'Falló'],
    [2, 'Ejemplo 2: Escribo Example #2', 'Aprobado'],
  ]);

  fs.rmSync(resultados, { recursive: true });
  fs.mkdirSync(resultados);
  escribir('solo', 30, 'passed', 'A');

  assert.deepEqual(pasosEjecutados('R1', carpeta).get('CP001')!.map((paso) => paso.descripcion), ['Escribo A']);
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('el informe muestra el anillo de aprobación, los módulos, los hallazgos y los datos sin las claves', () => {
  const html = documentoRunly({ ...PLAN, casos: [
    { ...PLAN.casos[0], modulo: 'reservas', datos: 'usuario: ana\nclave: Secreta.123 y contraseña OtraClave9; token=abc123, monto=500' },
    { ...PLAN.casos[0], id: 'CP002', modulo: 'pagos', resultado: 'Falló', motivo: 'No se pudo pagar', pasos: [{ numero: 1, descripcion: 'Pagar', resultado: 'Falló', captura: PIXEL, duracion: '1,2 s' }] },
  ] });

  assert.match(html, /aria-label="50% de casos aprobados"/);
  assert.match(html, /Resultado por módulo/);
  assert.match(html, /reservas/);
  assert.match(html, /Hallazgos/);
  assert.match(html, /usuario: ana/);
  assert.doesNotMatch(html, /Secreta\.123|OtraClave9|abc123/);
  assert.match(html, /token=••••••, monto=500/);
  assert.match(html, /href="#CP002"/);
  assert.match(html, /1,2 s/);
});
