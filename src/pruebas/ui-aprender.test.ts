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

test('glosaDeLinea explica cada línea de TypeScript en palabras simples', async () => {
  const { glosaDeLinea } = await import('../ui/web/aprender.js');
  const page = 'src/pages/R1/nominas/NominasPage.ts';
  assert.deepEqual(glosaDeLinea("import { BasePage } from '../../BasePage';", page), { id: 'import', texto: 'Trae BasePage de BasePage' });
  assert.deepEqual(glosaDeLinea('export class NominasPage extends BasePage {', page), { id: 'herencia', texto: 'La pantalla NominasPage; hereda las acciones de BasePage' });
  assert.deepEqual(glosaDeLinea("  private readonly botonCrear = this.page.getByRole('button', { name: 'Crear nómina' });", page), { id: 'localizador', texto: 'Guarda dónde está el botón "Crear nómina"' });
  assert.deepEqual(glosaDeLinea('  async crear(monto: string): Promise<void> {', page), { id: 'async', texto: 'Acción "crear" (recibe monto)' });
  assert.deepEqual(glosaDeLinea('    await this.click(this.botonCrear);', page), { id: 'acciones', texto: 'Hace clic en botonCrear y deja la foto' });
  assert.deepEqual(glosaDeLinea("    await this.sendKeys(this.page.getByRole('textbox', { name: 'Monto' }), monto);", page), { id: 'acciones', texto: 'Escribe monto en el campo "Monto" y deja la foto' });
  assert.deepEqual(glosaDeLinea("    await this.validarVisible('Se ve la nómina', fila);", page), { id: 'validar', texto: 'Revisa: "Se ve la nómina"; si no se ve, falla' });
  assert.deepEqual(glosaDeLinea("When('creo una nómina de {string}', async ({ nominasPage }, monto) => {", 'src/steps/R1/nominas/nominas.steps.ts'), { id: 'when', texto: 'Une el paso "creo una nómina de {string}" con su código' });
  assert.deepEqual(glosaDeLinea('  await nominasPage.crear(monto);', 'src/steps/R1/nominas/nominas.steps.ts'), { id: 'fixture', texto: 'Le pide a nominasPage que haga "crear"' });
  assert.equal(glosaDeLinea('  }', page), null);
  assert.equal(glosaDeLinea('', page), null);
});

test('glosaDeLinea explica cada línea de Gherkin', async () => {
  const { glosaDeLinea } = await import('../ui/web/aprender.js');
  const feature = 'src/features/R1/nominas/nominas.feature';
  assert.deepEqual(glosaDeLinea('  @CP002 @nominas @R100', feature), { id: 'etiqueta', texto: 'Caso CP002, módulo nominas, requerimiento R100' });
  assert.deepEqual(glosaDeLinea('  Escenario: Crear nómina', feature), { id: 'escenario', texto: 'Un caso de prueba: "Crear nómina"' });
  assert.deepEqual(glosaDeLinea('    Dado que ingreso al portal', feature), { id: 'dado', texto: 'Contexto: cómo empieza el caso' });
  assert.deepEqual(glosaDeLinea('    Cuando creo una nómina de "250000"', feature), { id: 'dado', texto: 'Lo que hace el usuario (dato: "250000")' });
  assert.deepEqual(glosaDeLinea('    Entonces veo la nómina creada', feature), { id: 'dado', texto: 'Lo que se revisa al final' });
});

test('glosaDeLinea explica los archivos de textos, la presentación de pages y las acciones propias', async () => {
  const { glosaDeLinea } = await import('../ui/web/aprender.js');
  const mensajes = 'src/pages/R1/nominas/NominasMensajes.ts';
  assert.deepEqual(glosaDeLinea('export const NominasMensajes = {', mensajes), { id: 'evidencia', texto: 'Reúne los textos de NominasMensajes' });
  assert.deepEqual(glosaDeLinea("  crear: { paso: 'Crear nómina', ok: 'Creada', falla: 'No se creó' },", mensajes), { id: 'evidencia', texto: 'Textos de "crear": "Crear nómina"' });
  assert.deepEqual(glosaDeLinea("    falla: 'No se creó la nómina',", mensajes), { id: 'evidencia', texto: 'Se anota si falla: "No se creó la nómina"' });
  assert.deepEqual(glosaDeLinea('  creada: (monto: string): MensajeValidacion => ({', mensajes), { id: 'evidencia', texto: 'Textos de "creada", armados con monto' });
  assert.deepEqual(glosaDeLinea('    paso: (nombre: string) => `Abrir ${nombre}`,', mensajes), { id: 'evidencia', texto: 'Paso que se anota: "Abrir ${nombre}"' });
  assert.deepEqual(glosaDeLinea('    descripcion: (nombre: string) => `Clic en ${nombre}`,', mensajes), { id: 'evidencia', texto: 'Describe la acción: "Clic en ${nombre}"' });
  assert.deepEqual(glosaDeLinea("  titulo: 'Nóminas',", mensajes), { id: 'evidencia', texto: '"titulo" es "Nóminas"' });
  const fixtures = 'src/support/fixtures.ts';
  assert.deepEqual(glosaDeLinea('  nominasPage: async ({ page }, use) => {', fixtures), { id: 'fixture', texto: 'Crea nominasPage para quien la pida' });
  assert.deepEqual(glosaDeLinea('    await use(new NominasPage(page));', fixtures), { id: 'fixture', texto: 'Entrega NominasPage a la prueba' });
  assert.deepEqual(glosaDeLinea('  nominasPage: NominasPage;', fixtures), { id: 'tipo', texto: 'nominasPage es de tipo NominasPage' });
  const page = 'src/pages/R1/nominas/NominasPage.ts';
  assert.deepEqual(glosaDeLinea('    await this.abrirMenu();', page), { id: 'acciones', texto: 'Usa la acción "abrirMenu"' });
  assert.deepEqual(glosaDeLinea('    super(page);', page), { id: 'herencia', texto: 'Prepara lo que hereda de la clase base' });
  assert.equal(glosaDeLinea("  titulo: 'Nóminas',", page), null);
});
