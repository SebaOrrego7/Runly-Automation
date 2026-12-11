import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { generarCaso, guardarCaso, mapaDelProyecto, nombresPorDefecto } from '../ui/servidor/ayudante';
import type { Perfil } from '../ui/servidor/perfil';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'pagina-nueva-'));
const PERFIL: Perfil = { tipo: 'existente', lenguaje: 'TypeScript', gherkin: true, pom: true, carpetaPruebas: 'src', carpetaPaginas: 'src/pages', ejemplo: '', comando: 'npx cucumber-js', url: '' };

const escribir = (ruta: string, texto: string): void => {
  fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
  fs.writeFileSync(path.join(raiz, ruta), texto);
};

escribir('src/pages/BasePage.ts', `import type { Locator, Page } from 'playwright';
import type { Informe } from '../utils/informe';

export abstract class BasePage {
  protected constructor(protected readonly page: Page, protected readonly pdfReport: Informe) {}
  async click(element: Locator, paso: string, descripcion: string): Promise<void> {
  }
  async sendKeys(element: Locator, parametro: string, paso: string, descripcion: string): Promise<void> {
  }
}
`);

after(() => fs.rmSync(raiz, { recursive: true, force: true }));

const borrador = (nombres: { feature: string; steps: string; pagina: string }) => ({
  requerimiento: 'plan',
  id: 'CP001',
  nombre: 'Reservar una sala',
  nombres,
  pasos: [
    { palabra: 'When', texto: 'Reservo para el "12-12-2026"', acciones: [
      { clase: '', metodo: '', argumentos: [], tipo: 'escribir', elemento: 'campo:Fecha', valor: '12-12-2026' },
      { clase: '', metodo: '', argumentos: [], tipo: 'clic', elemento: 'boton:Reservar' },
    ] },
    { palabra: 'Then', texto: 'Se ve la reserva', acciones: [{ clase: '', metodo: '', argumentos: [], tipo: 'ver', elemento: 'texto:Reserva creada' }] },
  ],
});

test('los nombres por defecto salen del nombre del caso', () => {
  assert.deepEqual(nombresPorDefecto('Reservar una sala (válida)', 'CP001'), { feature: 'reservar-una-sala-valida', steps: 'reservar-una-sala-valida', pagina: 'ReservarUnaSalaValida' });
  assert.deepEqual(nombresPorDefecto('', 'CP001'), { feature: 'CP001', steps: 'CP001', pagina: 'CP001' });
});

test('las acciones simples crean una page como las del proyecto', () => {
  const archivos = generarCaso(raiz, PERFIL, borrador({ feature: 'reserva', steps: 'reserva', pagina: 'Reserva' }));
  assert.deepEqual(archivos.map((archivo) => archivo.ruta), ['src/features/runly/plan/reserva.feature', 'src/steps/runly/plan/reserva.steps.ts', 'src/pages/runly/plan/ReservaPage.ts']);
  const [, pasos, pagina] = archivos.map((archivo) => archivo.texto);

  assert.match(pagina, /export class ReservaPage extends BasePage \{/);
  assert.match(pagina, /constructor\(page: Page, pdfReport: Informe\) \{\n {4}super\(page, pdfReport\);/);
  assert.match(pagina, /import type \{ Informe \} from '\.\.\/\.\.\/\.\.\/utils\/informe';/);
  assert.match(pagina, /import \{ BasePage \} from '\.\.\/\.\.\/BasePage';/);
  assert.match(pagina, /this\.inputFecha = page\.getByLabel\('Fecha'\);/);
  assert.match(pagina, /this\.btnReservar = page\.getByRole\('button', \{ name: 'Reservar' \}\);/);
  assert.match(pagina, /async escribirFecha\(valor: string\): Promise<void> \{\n {4}await this\.sendKeys\(this\.inputFecha, valor, 'Escribir en Fecha', 'Se escribe en Fecha'\);/);
  assert.match(pagina, /async clicReservar\(\): Promise<void> \{\n {4}await this\.click\(this\.btnReservar, 'Clic en Reservar', 'Clic en Reservar'\);/);
  assert.match(pagina, /async seVeReservaCreada\(\): Promise<boolean> \{/);

  assert.match(pasos, /import \{ ReservaPage \} from '\.\.\/\.\.\/\.\.\/pages\/runly\/plan\/ReservaPage';/);
  assert.match(pasos, /new ReservaPage\(this\.page, this\.pdfReport\)\.escribirFecha\(dato1\);/);
  assert.match(pasos, /assert\.ok\(await new ReservaPage\(this\.page, this\.pdfReport\)\.seVeReservaCreada\(\)/);
});

test('al cambiar el nombre y guardar otra vez no quedan los archivos anteriores', () => {
  guardarCaso(raiz, PERFIL, borrador({ feature: 'uno', steps: 'uno', pagina: 'Uno' }));
  guardarCaso(raiz, PERFIL, borrador({ feature: 'dos', steps: 'dos', pagina: 'Dos' }));

  assert.equal(fs.existsSync(path.join(raiz, 'src/steps/runly/plan/uno.steps.ts')), false);
  assert.equal(fs.existsSync(path.join(raiz, 'src/pages/runly/plan/UnoPage.ts')), false);
  assert.equal(fs.existsSync(path.join(raiz, 'src/pages/runly/plan/DosPage.ts')), true);
});

test('no pisa los archivos de otro caso con el mismo nombre', () => {
  assert.throws(() => guardarCaso(raiz, PERFIL, { ...borrador({ feature: 'dos', steps: 'dos', pagina: 'Dos' }), id: 'CP002' }), /cambia el nombre/);
});

test('dos casos con el mismo nombre no chocan: el segundo lleva su ID', () => {
  const igual = (id: string) => {
    const base = borrador({ feature: '', steps: '', pagina: '' });
    return { ...base, id, requerimiento: 'repetidos', pasos: base.pasos.map((paso) => ({ ...paso, texto: `${id}: ${paso.texto}` })) };
  };
  guardarCaso(raiz, PERFIL, igual('CP001'));

  assert.deepEqual(guardarCaso(raiz, PERFIL, { ...igual('CP002'), pasos: igual('CP002').pasos.map((paso) => ({ ...paso, texto: `Otra vez: ${paso.texto}` })) }), [
    'src/features/runly/repetidos/reservar-una-sala-CP002.feature',
    'src/steps/runly/repetidos/reservar-una-sala-CP002.steps.ts',
    'src/pages/runly/repetidos/ReservarUnaSalaCP002Page.ts',
  ]);
});

test('el mapa para Claude dice cómo se leen las claves, sin mostrar sus valores', () => {
  escribir('src/utils/config.ts', 'export function get(clave: string): string {\n  return clave;\n}\n');
  escribir('src/resources/config.local.properties', 'qa.usuario=nombre-secreto\n');

  const mapa = mapaDelProyecto(raiz, PERFIL);

  assert.match(mapa, /Las claves se leen con get\('qa\.usuario'\), importando get desde src\/utils\/config\.ts/);
  assert.doesNotMatch(mapa, /nombre-secreto/);
});

test('una contraseña escrita en el armador va a .env.local y no al código', () => {
  const caso = { ...borrador({ feature: 'ingreso', steps: 'ingreso', pagina: 'Ingreso' }), id: 'CP009', pasos: [
    { palabra: 'Given', texto: 'Escribo la contraseña', acciones: [{ clase: '', metodo: '', argumentos: [], tipo: 'escribir', elemento: 'campo:Clave', valor: "Secreta#1 de'prueba" }] },
  ] };

  const antes = generarCaso(raiz, PERFIL, caso);
  assert.doesNotMatch(antes.map((archivo) => archivo.texto).join('\n'), /Secreta/);
  assert.match(antes.map((archivo) => archivo.texto).join('\n'), /process\.loadEnvFile\('\.env\.local'\)[\s\S]*process\.env\.QA_CLAVE/);
  assert.equal(fs.existsSync(path.join(raiz, '.env.local')), false);

  guardarCaso(raiz, PERFIL, caso);
  guardarCaso(raiz, PERFIL, caso);

  assert.equal(fs.readFileSync(path.join(raiz, '.env.local'), 'utf-8'), 'QA_CLAVE="Secreta#1 de\'prueba"\n');
  assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf-8'), /^\.env\.local$/m);
});

test('la prueba armada sin Gherkin lleva las etiquetas del caso y del plan', () => {
  const [spec] = generarCaso(raiz, { ...PERFIL, gherkin: false }, { ...borrador({ feature: 'sin-gherkin', steps: 'sinGherkin', pagina: 'SinGherkin' }), id: 'CP010' });

  assert.match(spec.texto, /test\('CP010 Reservar una sala @CP010 @plan'/);
});
