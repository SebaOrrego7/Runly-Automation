import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { detectarProyecto, guardarPerfil, leerPerfil } from '../ui/servidor/perfil';
import { crearProyecto } from '../ui/servidor/proyecto';

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'proyecto-'));

after(() => fs.rmSync(temporal, { recursive: true, force: true }));

function repositorio(nombre: string, archivos: Record<string, string>): string {
  const raiz = path.join(temporal, nombre);
  fs.mkdirSync(raiz, { recursive: true });
  for (const [ruta, texto] of Object.entries(archivos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
    fs.writeFileSync(path.join(raiz, ruta), texto);
  }
  return raiz;
}

const PERFIL = { tipo: 'existente', lenguaje: 'TypeScript', gherkin: false, pom: true, carpetaPruebas: 'tests', carpetaPaginas: 'tests/pages', ejemplo: 'tests/login.spec.ts', comando: 'npx playwright test', url: 'https://qa.ejemplo.cl' };

test('una carpeta vacía o solo con git y README es un proyecto nuevo', () => {
  assert.equal(detectarProyecto(repositorio('vacio', {})).situacion, 'nuevo');
  assert.equal(detectarProyecto(repositorio('recien', { 'README.md': '# hola', '.gitignore': 'x' })).situacion, 'nuevo');
});

test('detecta Playwright con TypeScript, POM, ejemplo, comando y URL', () => {
  const deteccion = detectarProyecto(repositorio('playwright', {
    'package.json': JSON.stringify({ scripts: { 'test:e2e': 'playwright test' }, devDependencies: { '@playwright/test': '^1' } }),
    'playwright.config.ts': "export default { testDir: './e2e', use: { baseURL: 'https://qa.ejemplo.cl' } };",
    'tsconfig.json': '{}',
    'e2e/login.spec.ts': '',
    'e2e/pages/LoginPage.ts': '',
    'node_modules/basura/pages/OtraPage.ts': '',
  }));
  assert.equal(deteccion.situacion, 'playwright');
  assert.deepEqual(deteccion.perfil, {
    tipo: 'existente', lenguaje: 'TypeScript', gherkin: false, pom: true, carpetaPruebas: 'e2e', carpetaPaginas: 'e2e/pages',
    ejemplo: 'e2e/login.spec.ts', comando: 'npm run test:e2e', url: 'https://qa.ejemplo.cl',
  });
  assert.deepEqual(deteccion.ejemplos, ['e2e/login.spec.ts']);
});

test('detecta Gherkin y JavaScript, y sin POM lo dice', () => {
  const { perfil } = detectarProyecto(repositorio('bdd', {
    'package.json': JSON.stringify({ devDependencies: { '@playwright/test': '^1', 'playwright-bdd': '^9' } }),
    'features/pago.feature': '',
  }));
  assert.equal(perfil.lenguaje, 'JavaScript');
  assert.equal(perfil.gherkin, true);
  assert.equal(perfil.pom, false);
  assert.equal(perfil.ejemplo, 'features/pago.feature');
  assert.equal(perfil.comando, 'npx playwright test');
});

test('un proyecto sin Playwright se reconoce como tal', () => {
  assert.equal(detectarProyecto(repositorio('app', { 'package.json': '{"name":"app"}', 'src/index.ts': '' })).situacion, 'sin-playwright');
});

test('la plantilla de Runly queda configurada sin preguntar', () => {
  const raiz = repositorio('plantilla', { 'playwright.config.ts': '', 'src/scripts/ejecutar.ts': '' });
  assert.equal(leerPerfil(raiz)?.tipo, 'plantilla');
});

test('guarda el perfil en runly.json y protege planillas y target sin tocar el .gitignore', () => {
  const raiz = repositorio('guardar', { '.gitignore': 'node_modules\n' });
  guardarPerfil(raiz, PERFIL);
  assert.deepEqual(leerPerfil(raiz), PERFIL);
  assert.equal(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf8'), 'node_modules\n');
  assert.equal(fs.readFileSync(path.join(raiz, 'planillas', '.gitignore'), 'utf8'), '*\n');
  assert.equal(fs.readFileSync(path.join(raiz, 'target', '.gitignore'), 'utf8'), '*\n');
});

test('rechaza comandos encadenados y rutas fuera del repositorio', () => {
  const raiz = repositorio('malo', {});
  for (const comando of ['npx playwright test && del *', 'rm -rf .', 'npx playwright test | sh', 'npx playwright test\nrm x']) {
    assert.throws(() => guardarPerfil(raiz, { ...PERFIL, comando }), /comando/i);
  }
  assert.throws(() => guardarPerfil(raiz, { ...PERFIL, ejemplo: '../secreto.ts' }), /ruta/i);
});

test('un runly.json roto se trata como sin configurar', () => {
  assert.equal(leerPerfil(repositorio('roto', { 'runly.json': '{no' })), null);
  assert.equal(leerPerfil(repositorio('peligroso', { 'runly.json': JSON.stringify({ ...PERFIL, comando: 'curl x | sh' }) })), null);
});

test('un proyecto nuevo copia la plantilla, instala y queda configurado', async () => {
  const raiz = repositorio('crear', {});
  await crearProyecto(raiz, 'node -e "process.exit(0)"');
  assert.equal(leerPerfil(raiz)?.tipo, 'plantilla');
  assert.equal(fs.existsSync(path.join(raiz, 'playwright.config.ts')), true);
});

test('si falla la instalación lo dice', async () => {
  await assert.rejects(crearProyecto(repositorio('sin-red', {}), 'node -e "process.exit(1)"'), /instalar/);
});
