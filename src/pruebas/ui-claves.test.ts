import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { clavesDeFilas, clavesEnTexto, escribirSecretos, guardarClaves, ocultarClaves } from '../ui/servidor/secretos';

const carpeta = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'claves-'));
const LOCAL = ['src', 'resources', 'config.local.properties'];

test('reconoce las claves escritas en los pasos sin confundirlas con frases', () => {
  assert.deepEqual(clavesEnTexto('Usuario: ana\nClave: Demo.123-x'), ['Demo.123-x']);
  assert.deepEqual(clavesEnTexto('Entrar con la contraseña es Demo123! y seguir'), ['Demo123!']);
  assert.deepEqual(clavesEnTexto('password=secreto'), ['secreto']);
  assert.deepEqual(clavesEnTexto('Clave: "Demo#2026"; Perfil: admin'), ['Demo#2026']);
  assert.deepEqual(clavesEnTexto('Clave: ingresar la que corresponde\nClave: incorrecta\nPalabra clave: de búsqueda'), []);
  assert.deepEqual(clavesEnTexto('clave equivocada=Mala.0000; clave incorrecta: Otra.999'), []);
});

test('reconoce la columna Clave de una hoja', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'Usuario'], ['B', 'Contraseña'], ['C', 'Rol']] as [string, string][] },
    { numero: 2, celdas: [['A', 'ana'], ['B', 'abcdef'], ['C', 'admin']] as [string, string][] },
    { numero: 3, celdas: [['A', 'beto'], ['B', 'Otra.456'], ['C', 'lector']] as [string, string][] },
  ];
  assert.deepEqual(clavesDeFilas(filas), ['abcdef', 'Otra.456']);
});

test('guarda las claves solo en el equipo y en el texto para Claude deja el nombre', () => {
  const raiz = carpeta();

  assert.equal(guardarClaves(raiz, ['Demo.123-x', 'Otra.456', 'Demo.123-x']), 2);
  assert.equal(guardarClaves(raiz, ['Otra.456']), 0);

  assert.equal(fs.readFileSync(path.join(raiz, ...LOCAL), 'utf-8'), 'qa.clave=Demo.123-x\nqa.clave2=Otra.456\n');
  assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf-8'), /^src\/resources\/config\.local\.properties$/m);
  assert.equal(ocultarClaves(raiz, 'Clave: Demo.123-x (Otra.456). XDemo.123-xY'), 'Clave: qa.clave (qa.clave2). XDemo.123-xY');
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('en un proyecto existente las deja en .env.local', () => {
  const raiz = carpeta();

  assert.equal(guardarClaves(raiz, ['Demo.123-x'], true), 1);

  assert.equal(ocultarClaves(raiz, 'usa Demo.123-x'), 'usa QA_CLAVE');
  assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf-8'), /^\.env\.local$/m);
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('la elección de navegador no se trata como una clave', () => {
  const raiz = carpeta();
  fs.mkdirSync(path.join(raiz, 'src', 'resources'), { recursive: true });
  fs.writeFileSync(path.join(raiz, ...LOCAL), 'navegador.canal=msedge\nqa.usuario=ana.demo\n');

  assert.deepEqual(escribirSecretos(raiz).nombres, ['qa.usuario']);
  fs.rmSync(raiz, { recursive: true, force: true });
});
