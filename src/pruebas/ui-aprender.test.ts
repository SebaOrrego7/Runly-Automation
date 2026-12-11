import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { preguntarAClaude } from '../ui/servidor/aprender';

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'aprender-'));
const claudeFalso = path.join(temporal, 'claude.js');
fs.writeFileSync(claudeFalso, `
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  if (entrada.includes('falla')) { process.stderr.write('sin cuota'); process.exit(1); }
  process.stdout.write('Modelo ' + process.argv[process.argv.indexOf('--model') + 1] + ': ' + (entrada.includes('async') && entrada.includes('LoginPage.ts') ? 'explico async en LoginPage.ts' : 'sin contexto'));
});
`);
const comando = [process.execPath, claudeFalso];

test('preguntarAClaude envía la pregunta con el concepto y el archivo, y devuelve la respuesta', async () => {
  const respuesta = await preguntarAClaude({ pregunta: '¿Para qué sirve?', concepto: 'async', ruta: 'src/pages/R1/login/LoginPage.ts' }, comando);
  assert.equal(respuesta, 'Modelo haiku: explico async en LoginPage.ts');
});

test('preguntarAClaude rechaza una pregunta vacía', async () => {
  await assert.rejects(preguntarAClaude({ pregunta: '   ' }, comando), /Escribe tu pregunta/);
});

test('preguntarAClaude avisa si Claude falla', async () => {
  await assert.rejects(preguntarAClaude({ pregunta: 'esto falla' }, comando), /sin cuota/);
});

test('preguntarAClaude avisa si Claude no está instalado', async () => {
  await assert.rejects(preguntarAClaude({ pregunta: 'hola' }, null), /no está instalado/);
});

test('marcarConceptos marca palabras de TypeScript y de Gherkin con su concepto', async () => {
  const { marcarConceptos } = await import('../ui/web/aprender.js');
  const ts = marcarConceptos('<span class="gh-seccion">await</span> this.page.getByRole(<span class="gh-texto">\'button\'</span>) =&gt; loginPage', 'src/pages/R1/login/LoginPage.ts');
  assert.match(ts, /data-c="await"[^>]*><span class="gh-seccion">await<\/span><\/button>/);
  assert.match(ts, /data-c="localizador"[^>]*>getByRole</);
  assert.match(ts, /data-c="flecha"[^>]*>=&gt;</);
  assert.match(ts, /data-c="fixture"[^>]*>loginPage</);
  assert.doesNotMatch(ts, /data-c="[^"]+"[^>]*><span class="gh-texto">'button'/);
  const feature = marcarConceptos('<span class="gh-tag">@CP001</span>\n<span class="gh-seccion">Escenario:</span><span class="gh-titulo"> Ingresar</span>\n<span class="gh-paso">Cuando</span> hago click con <span class="gh-texto">&quot;1&quot;</span>', 'src/features/R1/login/login.feature');
  assert.match(feature, /data-c="etiqueta"/);
  assert.match(feature, /data-c="escenario"/);
  assert.match(feature, /data-c="dado"/);
  assert.match(feature, /data-c="comillas"/);
  assert.doesNotMatch(feature, /data-c="acciones"/);
});

test('las notas dicen para qué sirve cada cosa, una sola vez y sin repetir el código', async () => {
  const { glosaDeLinea, codigoConNotas } = await import('../ui/web/aprender.js');
  const ids = (ruta: string, lineas: string[]) => lineas.map((linea) => glosaDeLinea(linea, ruta)?.id ?? null);
  const page = 'src/pages/R1/nominas/NominasPage.ts';
  assert.deepEqual(ids(page, [
    "import { BasePage } from '../../BasePage';", 'export class NominasPage extends BasePage {', "  private readonly boton = this.page.getByRole('button');",
    '  async crear(monto: string): Promise<void> {', '    await this.click(this.boton);', "    await this.validarVisible('Se ve', fila);", '    await this.abrirMenu();', '  }',
  ]), ['import', 'herencia', 'localizador', 'async', 'acciones', 'validar', 'await', null]);
  assert.deepEqual(ids('a.steps.ts', ["When('creo', async ({ nominasPage }) => {", '  await nominasPage.crear();']), ['when', 'fixture']);
  assert.deepEqual(ids('a.feature', ['@CP002', 'Escenario: Crear', 'Dado que ingreso', 'Entonces veo']), ['etiqueta', 'escenario', 'dado', 'dado']);
  assert.deepEqual(ids('src/pages/R1/NominasMensajes.ts', ['export const NominasMensajes = {', "  crear: { paso: 'Crear' },"]), ['evidencia', 'evidencia']);

  const lineas = ['    await this.click(this.botonCrear);', '    await this.click(this.botonGuardar);'];
  const html = codigoConNotas(lineas, ['', ''], page, false);
  assert.equal(html.match(/class="glosa"/g)?.length, 1);
  assert.doesNotMatch(html, /botonCrear|botonGuardar/);
});
