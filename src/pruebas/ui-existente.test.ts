import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { lineaDePrueba } from '../ui/servidor/existente';
import type { Perfil } from '../ui/servidor/perfil';
import { excelDePrueba } from './excelDePrueba';

const PERFIL: Perfil = { tipo: 'existente', lenguaje: 'TypeScript', gherkin: false, pom: true, carpetaPruebas: 'tests', carpetaPaginas: 'tests/pages', ejemplo: 'tests/login.spec.ts', comando: 'npx playwright test', url: '' };
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'existente-'));

after(() => fs.rmSync(temporal, { recursive: true, force: true }));

test('ejecuta solo el caso, con reporte aparte', () => {
  const linea = lineaDePrueba(PERFIL, 'CP001');
  assert.equal(linea, 'npx playwright test --grep "\\bCP001\\b" --reporter=list,html --output=target/runly/resultados/CP001 --trace=on');
  assert.match(lineaDePrueba({ ...PERFIL, comando: 'npm run test:e2e' }, 'CP001'), /^npm run test:e2e -- --grep/);
  assert.match(lineaDePrueba({ ...PERFIL, gherkin: true }, 'CP001'), /^npx bddgen && npx playwright test/);
});

test('un ID con comillas o signos no llega a la consola', () => {
  const linea = lineaDePrueba(PERFIL, 'CP"1 & del *');
  assert.doesNotMatch(linea, /&|\*|CP"/);
});

test('recorre un caso en un repositorio existente sin reescribir su código', () => {
  const raiz = path.join(temporal, 'repo');
  const escribir = (ruta: string, texto: string): void => {
    fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
    fs.writeFileSync(path.join(raiz, ruta), texto);
  };
  escribir('runly.json', JSON.stringify(PERFIL));
  escribir('README.md', '# Convenciones');
  escribir('tests/pages/LoginPage.ts', 'export class LoginPage {}\n');
  fs.mkdirSync(path.join(raiz, 'planillas', 'R100'), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'planillas', 'R100', 'casos.xlsx'), excelDePrueba([['ID', 'Nombre', 'Pasos', 'Resultado esperado'], ['CP001', 'Entrar', '1. Entrar', 'Ve el inicio']]));
  const claude = path.join(temporal, 'claude.js');
  fs.writeFileSync(claude, `
const fs = require('fs');
let entrada = '';
process.stdin.on('data', (parte) => entrada += parte).on('end', () => {
  fs.appendFileSync(${JSON.stringify(path.join(temporal, 'entradas.txt'))}, entrada + '\\n=====\\n');
  const usar = (nombre, ruta, texto) => { fs.mkdirSync(require('path').dirname(ruta), { recursive: true }); fs.writeFileSync(ruta, texto);
    console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: nombre, input: { file_path: ruta, content: texto } }] } })); };
  usar('Write', 'tests/entrar.spec.ts', entrada.includes('La prueba del caso') ? 'corregida CP001' : 'test CP001');
  if (!entrada.includes('Restauré')) usar('Write', 'tests/pages/LoginPage.ts', 'reescrito\\n');
  console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Listo' }));
});`);
  const pruebas = path.join(temporal, 'pruebas.js');
  fs.writeFileSync(pruebas, "process.exit(require('fs').readFileSync('tests/entrar.spec.ts', 'utf8').startsWith('corregida') ? 0 : 1);");
  const guion = path.join(temporal, 'correr.ts');
  const servidor = path.resolve('src', 'ui', 'servidor').replaceAll('\\', '/');
  fs.writeFileSync(guion, `
import { automatizar } from '${servidor}/automatizacion';
import { casosConEstado } from '${servidor}/requerimientos';
automatizar({ requerimiento: 'R100', modulo: 'general', comandoAsistente: [process.execPath, ${JSON.stringify(claude)}], comandoPruebas: [process.execPath, ${JSON.stringify(pruebas)}], comprobarConexion: async () => ({ ok: true, mensaje: '' }) })
  .then((fin) => { console.log(JSON.stringify({ fin: fin.casos, casos: casosConEstado('R100').casos })); process.exit(0); });
`);
  const resultado = spawnSync(process.execPath, [path.resolve('node_modules', 'tsx', 'dist', 'cli.mjs'), guion], { cwd: raiz, encoding: 'utf8', timeout: 60_000 });
  assert.equal(resultado.status, 0, resultado.stderr);
  const { fin, casos } = JSON.parse(resultado.stdout.trim().split('\n').at(-1)!);
  assert.equal(fin[0].estado, 'listo');
  assert.equal(casos[0].estado, 'pasó');
  assert.deepEqual(casos[0].archivos, ['tests/entrar.spec.ts']);
  assert.equal(fs.readFileSync(path.join(raiz, 'tests/pages/LoginPage.ts'), 'utf8'), 'export class LoginPage {}\n');
  assert.equal(fs.existsSync(path.join(raiz, 'src')), false);
  assert.equal(fs.readFileSync(path.join(raiz, 'tests/entrar.spec.ts'), 'utf8'), 'corregida CP001');
  const entradas = fs.readFileSync(path.join(temporal, 'entradas.txt'), 'utf8');
  assert.match(entradas, /tests\/login\.spec\.ts/);
  assert.match(entradas, /README\.md/);
  assert.match(entradas, /Restauré tests\/pages\/LoginPage\.ts/);
});
