import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogoDesdeCodigo, pasoDefinido, type PasoDefinido } from '../ui/servidor/catalogo';
import { escribirFeature, leerFeature, nuevoEscenarioDesdeCaso, type FeatureEditable } from '../ui/servidor/gherkin';

const ESQUEMA = `@R100
Feature: Carga de nómina

  Carga de archivos de nómina.

  Background:
    Given Ingreso al portal

  #npm test -- --tags "@CP002"
  @CP002 @Carga @R100
  Scenario Outline: Cargar archivo <formato>

    When  Cargo el archivo "<archivo>"
    And   Presiono Cargar
    Then  Se muestra el mensaje "Carga exitosa"

    Examples:
      | formato | archivo     |
      | xlsx    | nomina.xlsx |
      | csv     | nomina.csv  |

  @CP003 @Carga @R100 @NoAutomatizable
  Scenario: Cargar sin archivo

    When  Presiono Cargar
    Then  Se muestra el mensaje "Debe adjuntar un archivo"
`;

function editable(texto: string): FeatureEditable {
  const feature = leerFeature(texto);
  assert.ok(!('soloTexto' in feature), 'se esperaba un feature editable');
  return feature;
}

test('un feature simple se lee y se escribe igual que el archivo', () => {
  const texto = 'Feature: Editor\n\n  @CP001\n  Scenario: Abrir\n\n    Given abro la página\n    When  escribo un dato\n    Then  veo el resultado\n';
  assert.equal(escribirFeature(editable(texto)), texto);
});

test('un esquema con ejemplos, antecedentes y tags de feature va y vuelve sin cambios', () => {
  const feature = editable(ESQUEMA);
  assert.deepEqual(feature.tags, ['@R100']);
  assert.deepEqual(feature.antecedentes, [{ palabra: 'Given', texto: 'Ingreso al portal' }]);
  assert.equal(feature.escenarios[0].tipo, 'Scenario Outline');
  assert.equal(feature.escenarios[0].comando, 'npm test -- --tags "@CP002"');
  assert.deepEqual(feature.escenarios[0].ejemplos?.filas, [['xlsx', 'nomina.xlsx'], ['csv', 'nomina.csv']]);
  assert.deepEqual(feature.escenarios[1].tags, ['@CP003', '@Carga', '@R100', '@NoAutomatizable']);
  assert.equal(escribirFeature(feature), ESQUEMA);
});

test('un feature con docstring o tabla de datos se edita solo como texto', () => {
  const conDocstring = 'Feature: x\n\n  Scenario: y\n\n    Given algo\n      """\n      texto\n      """\n';
  const conTabla = 'Feature: x\n\n  Scenario: y\n\n    Given los datos\n      | a | b |\n';
  assert.ok('soloTexto' in leerFeature(conDocstring));
  assert.ok('soloTexto' in leerFeature(conTabla));
});

test('un feature en otro idioma se edita solo como texto', () => {
  assert.ok('soloTexto' in leerFeature('# language: es\nCaracterística: x\n'));
});

test('un caso del Excel crea su feature con ruta, tags y pasos', () => {
  const { ruta, texto } = nuevoEscenarioDesdeCaso({
    id: 'CP007', nombre: 'Validar código de institución numérico',
    pasos: '1. Ingresar al portal\n2. Escribir el código ABC\n', esperado: 'Se muestra un error',
  }, 'R100', 'cargaDocumento');
  assert.equal(ruta, 'src/features/R100/cargaDocumento/validarCodigoDeInstitucionNumerico.feature');
  const feature = editable(texto);
  assert.deepEqual(feature.escenarios[0].tags, ['@CP007', '@CargaDocumento', '@R100']);
  assert.equal(feature.escenarios[0].comando, 'npm test -- --tags "@CP007"');
  assert.deepEqual(feature.escenarios[0].pasos, [
    { palabra: 'Given', texto: 'Ingresar al portal' },
    { palabra: 'When', texto: 'Escribir el código ABC' },
    { palabra: 'Then', texto: 'Se muestra un error' },
  ]);
});

test('el catálogo se lee de los steps y reconoce los pasos definidos', () => {
  const catalogo: PasoDefinido[] = catalogoDesdeCodigo(`
    Given('Ingreso al portal', async ({ loginPage }) => {});
    When("Cargo el archivo {string}", async () => {});
    Then(/^Hay (\\d+) filas$/, async () => {});
  `, 'src/steps/a.steps.ts');
  assert.deepEqual(catalogo.map((paso) => paso.patron), ['Ingreso al portal', 'Cargo el archivo {string}', '/^Hay (\\d+) filas$/']);
  assert.equal(catalogo[0].archivo, 'src/steps/a.steps.ts');
  assert.equal(pasoDefinido('Ingreso al portal', catalogo), true);
  assert.equal(pasoDefinido('Algo nuevo', catalogo), false);
  assert.equal(pasoDefinido('Cargo el archivo "nomina.xlsx"', catalogo), true);
  assert.equal(pasoDefinido('Cargo el archivo nomina.xlsx', catalogo), false);
  assert.equal(pasoDefinido('Hay 3 filas', catalogo), true);
});
