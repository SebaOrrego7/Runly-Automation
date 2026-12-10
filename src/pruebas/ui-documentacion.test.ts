import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { leerHoja } from './leerHoja';
import { word } from '../ui/servidor/archivosDeOficina';
import { documentoPropio, documentoRunly, excelDelPlan, formatoGuardado, guardarFormato, pasosEjecutados, plantillaSegura, quitarFormato, type PlanDocumentado } from '../ui/servidor/documentacion';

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
