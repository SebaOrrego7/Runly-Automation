import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { catalogoDelProyecto, generarCaso, guardarCaso, type Borrador } from '../ui/servidor/ayudante';
import { lineaDePrueba } from '../ui/servidor/existente';
import type { Perfil } from '../ui/servidor/perfil';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ayudante-'));
after(() => fs.rmSync(raiz, { recursive: true, force: true }));

function escribir(ruta: string, texto: string): void {
  fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
  fs.writeFileSync(path.join(raiz, ruta), texto);
}

const PERFIL: Perfil = { tipo: 'existente', lenguaje: 'TypeScript', gherkin: true, pom: true, carpetaPruebas: 'src', carpetaPaginas: 'src/pages', ejemplo: 'src/features/login/login.feature', comando: 'npx playwright test', url: '' };

escribir('package.json', JSON.stringify({ scripts: { test: 'tsx src/utils/ejecutar.ts' }, devDependencies: { '@cucumber/cucumber': '1' } }));
escribir('src/pages/BasePage.ts', `export abstract class BasePage {
  protected constructor(protected readonly page: Page) {
  }

  // Hace clic.
  async click(element: Locator, paso: string, descripcion: string): Promise<void> {
    if (element) {
    }
  }

  private async esperar(element: Locator): Promise<void> {
  }
}
`);
escribir('src/pages/LoginPage.ts', `export class LoginPage extends BasePage {
  async ingresarUsuario(usuario: string): Promise<void> {
  }

  async estaVisible(): Promise<boolean> {
    return true;
  }
}
`);
escribir('src/steps/world.ts', `export class Mundo {
  loginPage(): LoginPage {
    return new LoginPage(this.page);
  }
}
`);
escribir('src/steps/login/login.steps.ts', `Given('Ingreso al portal', async function () {});
When('Presiono la opción {string}', async function () {});
`);
escribir('src/utils/verificaciones.ts', 'export async function validar(reporte: PdfReportManager, paso: string, ok: boolean, bien: string, mal: string) {}\n');
escribir('src/utils/config.ts', 'export function get(clave: string) { return clave; }\n');
escribir('src/resources/config.properties', 'qa.usuario=juan\nqa.clave=secreta\n');
escribir('src/features/login/login.feature', 'Feature: login\n');

const BORRADOR: Borrador = {
  requerimiento: 'plan-a',
  id: 'CP001',
  nombre: 'Entrar al portal',
  pasos: [
    { palabra: 'Given', texto: 'Ingreso al portal', acciones: [] },
    { palabra: 'When', texto: 'Escribo el usuario "ana" y pulso Entrar', acciones: [
      { clase: 'LoginPage', metodo: 'ingresarUsuario', argumentos: ['ana'] },
      { clase: 'LoginPage', metodo: 'ingresarUsuario', argumentos: ['config:qa.usuario'] },
      { clase: 'BasePage', metodo: 'click', argumentos: ['boton:Entrar'] },
    ] },
    { palabra: 'Then', texto: 'Veo el portal', acciones: [{ clase: 'LoginPage', metodo: 'estaVisible', argumentos: [] }] },
  ],
};

test('lee los pasos y métodos del proyecto, sin valores de la configuración', () => {
  const catalogo = catalogoDelProyecto(raiz, PERFIL);
  assert.deepEqual(catalogo.pasos.map((paso) => paso.texto), ['Ingreso al portal', 'Presiono la opción {string}']);
  assert.deepEqual(catalogo.paginas.map((pagina) => pagina.clase), ['LoginPage', 'BasePage']);
  const base = catalogo.paginas[1].metodos;
  assert.deepEqual(base.map((metodo) => metodo.nombre), ['click']);
  assert.equal(base[0].ayuda, 'Hace clic.');
  assert.deepEqual(catalogo.claves, ['qa.clave', 'qa.usuario']);
  assert.doesNotMatch(JSON.stringify(catalogo), /secreta|juan/);
});

test('arma el feature y solo los pasos nuevos, reutilizando las páginas', () => {
  const [feature, pasos] = generarCaso(raiz, PERFIL, BORRADOR);
  assert.equal(feature.ruta, 'src/features/runly/plan-a/entrar-al-portal.feature');
  assert.match(feature.texto, /@CP001 @plan-a\n {2}Scenario: Entrar al portal\n {4}Given Ingreso al portal\n/);
  assert.equal(pasos.ruta, 'src/steps/runly/plan-a/entrar-al-portal.steps.ts');
  assert.doesNotMatch(pasos.texto, /Ingreso al portal/);
  assert.match(pasos.texto, /When\('Escribo el usuario \{string\} y pulso Entrar', async function \(this: Mundo, dato1: string\)/);
  assert.match(pasos.texto, /await this\.loginPage\(\)\.ingresarUsuario\(dato1\);/);
  assert.match(pasos.texto, /ingresarUsuario\(get\('qa\.usuario'\)\);/);
  assert.match(pasos.texto, /this\.loginPage\(\)\.click\(this\.page\.getByRole\('button', \{ name: 'Entrar' \}\), /);
  assert.match(pasos.texto, /await validar\(this\.loginPage\(\)\.getPdfReport\(\)/);
  assert.match(pasos.texto, /from '\.\.\/\.\.\/world';/);
  assert.match(pasos.texto, /from '\.\.\/\.\.\/\.\.\/utils\/config';/);
});

test('guarda archivos nuevos, puede volver a guardarlos y no pisa los ajenos', () => {
  assert.equal(guardarCaso(raiz, PERFIL, BORRADOR).length, 2);
  const otra = generarCaso(raiz, PERFIL, BORRADOR);
  assert.match(otra[1].texto, /Veo el portal/);
  assert.equal(guardarCaso(raiz, PERFIL, BORRADOR).length, 2);
  escribir('src/features/runly/plan-a/CP002.feature', 'Feature: mío\n');
  assert.throws(() => guardarCaso(raiz, PERFIL, { ...BORRADOR, id: 'CP002', nombres: { feature: 'CP002', steps: 'CP002', pagina: 'CP002' } }), /ya existe/);
  assert.equal(fs.readFileSync(path.join(raiz, 'src/features/runly/plan-a/CP002.feature'), 'utf8'), 'Feature: mío\n');
});

test('con Cucumber ejecuta por tags con el comando del proyecto', () => {
  assert.equal(lineaDePrueba(PERFIL, 'CP001', raiz), 'npm test -- --tags "@CP001" --format html:target/runly/reportes/CP001/index.html');
});
