import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { agregarClavesNuevas, clavesEnElCodigo, escribirSecretos, instruccionDeAcceso } from '../ui/servidor/secretos';

const proyecto = (): string => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'acceso-'));
  fs.mkdirSync(path.join(raiz, 'src', 'resources'), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'src', 'resources', 'config.local.properties'), '# propio\nqa.usuario = 11111111-1\nqa.clave=clave#de\'prueba\nvacia=\n');
  return raiz;
};

test('entrega las claves al navegador sin poner sus valores en lo que lee Claude', () => {
  const raiz = proyecto();

  const { ruta, nombres } = escribirSecretos(raiz);

  assert.deepEqual(nombres, ['qa.usuario', 'qa.clave']);
  assert.equal(fs.readFileSync(ruta, 'utf-8'), 'qa.usuario=\'11111111-1\'\nqa.clave="clave#de\'prueba"\n');
  assert.equal(path.basename(ruta), '.env');
  assert.equal(fs.readFileSync(path.join(path.dirname(ruta), '.gitignore'), 'utf-8'), '*\n');
  const texto = instruccionDeAcceso(nombres, 'target/runly/plan/demo.txt').join('\n');
  assert.ok(texto.includes('qa.usuario, qa.clave') && texto.includes('target/runly/plan/demo.txt'));
  assert.ok(!texto.includes('11111111-1') && !texto.includes('prueba'));
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('agrega las claves que dejó Claude sin pisar las que ya había', () => {
  const raiz = proyecto();
  const nuevas = path.join(raiz, 'target', 'runly', 'claves-nuevas.properties');
  fs.mkdirSync(path.dirname(nuevas), { recursive: true });
  fs.writeFileSync(nuevas, 'qa.clave=otra\nportal.usuario=ana\n');

  agregarClavesNuevas(raiz);

  const texto = fs.readFileSync(path.join(raiz, 'src', 'resources', 'config.local.properties'), 'utf-8');
  assert.ok(texto.includes("qa.clave=clave#de'prueba") && !texto.includes('qa.clave=otra') && texto.endsWith('portal.usuario=ana\n'));
  assert.equal(fs.existsSync(nuevas), false);
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('detecta la clave escrita en el código nuevo y no en la que ya estaba', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'clave-'));
  const caso = { nombre: 'Ingresar', esperado: 'Se ve el inicio', datos: 'Usuario: persona.demo Clave: Clave.Demo-123' };
  const linea = "await ingresar('persona.demo', 'Clave.Demo-123');";
  assert.equal(clavesEnElCodigo(raiz, [{ ruta: 'tests/a.spec.ts', texto: linea, antes: '' }], caso).length, 1);
  assert.equal(clavesEnElCodigo(raiz, [{ ruta: 'tests/a.spec.ts', texto: linea, antes: linea }], caso).length, 0);
  assert.equal(clavesEnElCodigo(raiz, [{ ruta: 'tests/a.spec.ts', texto: linea, antes: '' }], { ...caso, nombre: 'Rechazar clave incorrecta' }).length, 0);
  assert.equal(clavesEnElCodigo(raiz, [{ ruta: 'target/runly/claves-nuevas.properties', texto: linea, antes: '' }], caso).length, 0);
  agregarClavesNuevas(raiz, true);
  fs.mkdirSync(path.join(raiz, 'target', 'runly'), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'target', 'runly', 'claves-nuevas.properties'), 'QA_CLAVE=Otra.Demo-456\n');
  agregarClavesNuevas(raiz, true);
  assert.match(fs.readFileSync(path.join(raiz, '.env.local'), 'utf-8'), /QA_CLAVE=Otra\.Demo-456/);
  assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf-8'), /^\.env\.local$/m);
  fs.rmSync(raiz, { recursive: true, force: true });
});
