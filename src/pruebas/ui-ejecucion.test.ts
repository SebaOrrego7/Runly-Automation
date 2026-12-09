import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import type { FullConfig, Suite, TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import ReporterUi from '../../plantilla/src/evidencia/reporterUi';
import { detener, ejecucionEnCurso, EjecucionEnCurso, ejecutar, esperarFin } from '../ui/servidor/ejecucion';

const ARCHIVO_SPEC = path.resolve('.features-gen', 'src', 'features', 'login', 'login.feature.spec.js');

function pruebaSimulada(): TestCase {
  const archivo = { type: 'file', title: 'login.feature.spec.js' };
  const describe = { type: 'describe', title: 'login', parent: archivo };
  return { id: 't1', title: 'Iniciar sesión', parent: describe, location: { file: ARCHIVO_SPEC, line: 1, column: 1 } } as unknown as TestCase;
}

function pasoSimulado(titulo: string, cambios: Partial<TestStep> = {}): TestStep {
  return { title: titulo, category: 'test.step', attachments: [], steps: [], ...cambios } as unknown as TestStep;
}

function eventos(carpeta: string): any[] {
  return fs.readFileSync(path.join(carpeta, 'ejecucion.ndjson'), 'utf-8').trim().split('\n').map((linea) => JSON.parse(linea));
}

test('el reporter escribe los eventos en orden y el estado del escenario', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-'));
  const reporter = new ReporterUi({ carpeta });
  const prueba = pruebaSimulada();
  const resultado = { status: 'failed', retry: 0, error: { message: '\u001b[31mNo se ve el botón\u001b[39m\nmás detalle' } } as unknown as TestResult;
  const primero = pasoSimulado('Given Ingreso al portal');
  const segundo = pasoSimulado('When Inicio sesión', { error: { message: 'No se ve el botón' } });
  const interno = pasoSimulado('expect', { category: 'expect' });

  reporter.onBegin({} as FullConfig, { allTests: () => [prueba] } as unknown as Suite);
  reporter.onTestBegin(prueba);
  reporter.onStepBegin(prueba, resultado, primero);
  reporter.onStepEnd(prueba, resultado, primero);
  reporter.onStepBegin(prueba, resultado, interno);
  reporter.onStepEnd(prueba, resultado, interno);
  reporter.onStepBegin(prueba, resultado, segundo);
  reporter.onStepEnd(prueba, resultado, segundo);
  reporter.onTestEnd(prueba, resultado);
  reporter.onEnd({ status: 'failed' } as never);

  const lineas = eventos(carpeta);
  assert.deepEqual(lineas.map((evento) => [evento.tipo, evento.estado ?? '', evento.resultado ?? '']), [
    ['inicio', '', ''],
    ['escenario', 'inicio', ''],
    ['paso', 'inicio', ''],
    ['paso', 'fin', 'passed'],
    ['paso', 'inicio', ''],
    ['paso', 'fin', 'failed'],
    ['escenario', 'fin', 'failed'],
    ['fin', '', 'failed'],
  ]);
  assert.equal(lineas[0].total, 1);
  assert.equal(lineas[1].rutaFeature, 'login/login.feature');
  assert.equal(lineas[5].error, 'No se ve el botón');
  const estado = JSON.parse(fs.readFileSync(path.join(carpeta, 'estado.json'), 'utf-8'));
  assert.equal(estado['login/login.feature › Iniciar sesión'].resultado, 'failed');
  assert.equal(estado['login/login.feature › Iniciar sesión'].error, 'No se ve el botón');
});

test('la captura adjunta a un paso queda en la carpeta de capturas', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-'));
  const reporter = new ReporterUi({ carpeta });
  const prueba = pruebaSimulada();
  const resultado = { status: 'passed', retry: 0 } as unknown as TestResult;
  const adjunto = pasoSimulado('Attach "captura"', {
    category: 'test.attach', attachments: [{ name: 'captura', contentType: 'image/jpeg', body: Buffer.from('jpg') }],
  });
  const accion = pasoSimulado('Presionar Ingresar', { steps: [adjunto] });

  reporter.onBegin({} as FullConfig, { allTests: () => [prueba] } as unknown as Suite);
  reporter.onTestBegin(prueba);
  reporter.onStepBegin(prueba, resultado, accion);
  reporter.onStepEnd(prueba, resultado, accion);

  const fin = eventos(carpeta).find((evento) => evento.tipo === 'paso' && evento.estado === 'fin');
  assert.match(fin.captura, /^capturas\/.+\.jpg$/);
  assert.deepEqual(fs.readFileSync(path.join(carpeta, 'capturas', path.basename(fin.captura))), Buffer.from('jpg'));
});

test('el título de un esquema se toma de su grupo para el estado', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-'));
  const reporter = new ReporterUi({ carpeta });
  const archivo = { type: 'file', title: 'x' };
  const feature = { type: 'describe', title: 'carga', parent: archivo };
  const esquema = { type: 'describe', title: 'Cargar archivo <formato>', parent: feature };
  const ejemplo = (id: string): TestCase => ({ id, title: `Example #${id}`, parent: esquema, location: { file: ARCHIVO_SPEC } }) as unknown as TestCase;
  reporter.onBegin({} as FullConfig, { allTests: () => [] } as unknown as Suite);
  reporter.onTestEnd(ejemplo('1'), { status: 'failed', retry: 0, error: { message: 'x' } } as unknown as TestResult);
  reporter.onTestEnd(ejemplo('2'), { status: 'passed', retry: 0 } as unknown as TestResult);
  const estado = JSON.parse(fs.readFileSync(path.join(carpeta, 'estado.json'), 'utf-8'));
  assert.equal(estado['login/login.feature › Cargar archivo <formato>'].resultado, 'failed');
});

test('no se puede ejecutar dos veces a la vez', async () => {
  const comando = [process.execPath, '-e', 'setTimeout(() => {}, 10000)'];
  ejecutar([], comando);
  assert.ok(ejecucionEnCurso());
  assert.throws(() => ejecutar([], comando), EjecucionEnCurso);
  detener();
  await esperarFin();
  assert.equal(ejecucionEnCurso(), null);
});
