import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import type { TestCase, TestResult } from '@playwright/test/reporter';
import { directorioEvidencia, guardarEvidencia, leerEvidencia } from '../evidencia/evidenciaEscenario';
import { agruparPorRequerimiento } from '../evidencia/generarReporte';
import type { ResultadoEscenario } from '../evidencia/pdfFeatureReport';
import ReporterPdf from '../evidencia/reporterPdf';
import { nombreDelEscenario } from '../evidencia/rutaFeature';

function escenarioDePrueba(nombre: string): ResultadoEscenario {
  return {
    nombre,
    inicio: new Date('2026-12-07T10:00:00Z'),
    fin: new Date('2026-12-07T10:00:05Z'),
    pasos: [
      { index: 1, paso: 'Abrir', descripcion: 'Se abre', detalleTecnico: null, estado: 'PASSED',
        captura: Buffer.from('jpg'), hora: new Date('2026-12-07T10:00:01Z') },
      { index: 2, paso: 'Validar', descripcion: 'No se ve', detalleTecnico: 'Error: x', estado: 'FAILED',
        captura: null, hora: new Date('2026-12-07T10:00:02Z') },
    ],
  };
}

function directorioTemporal(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'evidencia-'));
}

function terminarPrueba(reporter: ReporterPdf, carpeta: string, id: string, rutaFeature: string, nombre: string): void {
  guardarEvidencia(directorioEvidencia(id, 0, carpeta), escenarioDePrueba(nombre), { rutaFeature, navegador: 'Chrome 140' });
  reporter.onTestEnd({ id } as TestCase, { retry: 0 } as TestResult);
}

test('guardar y leer la evidencia conserva pasos, capturas y datos del feature', () => {
  const escenario = escenarioDePrueba('Iniciar sesión');
  const leido = leerEvidencia(guardarEvidencia(directorioTemporal(), escenario,
    { rutaFeature: 'login/login.feature', navegador: 'Chrome 140' }));
  assert.equal(leido.rutaFeature, 'login/login.feature');
  assert.equal(leido.navegador, 'Chrome 140');
  assert.equal(leido.escenario.nombre, 'Iniciar sesión');
  assert.equal(leido.escenario.fin.getTime(), escenario.fin.getTime());
  assert.deepEqual(leido.escenario.pasos.map((paso) => [paso.paso, paso.estado, paso.descripcion, paso.detalleTecnico]),
    [['Abrir', 'PASSED', 'Se abre', null], ['Validar', 'FAILED', 'No se ve', 'Error: x']]);
  assert.deepEqual(leido.escenario.pasos[0].captura, Buffer.from('jpg'));
  assert.equal(leido.escenario.pasos[1].captura, null);
  assert.equal(leido.escenario.pasos[0].hora.getTime(), escenario.pasos[0].hora.getTime());
});

test('el reporter agrupa los escenarios por feature', () => {
  const carpeta = directorioTemporal();
  const reporter = new ReporterPdf({ carpetaEvidencia: carpeta });
  terminarPrueba(reporter, carpeta, 'a', 'login/login.feature', 'A');
  terminarPrueba(reporter, carpeta, 'b', 'login/login.feature', 'B');
  terminarPrueba(reporter, carpeta, 'c', 'R1/pagos/pagos.feature', 'C');
  const grupos = reporter.escenariosPorFeature();
  assert.equal(grupos.size, 2);
  assert.deepEqual(grupos.get('login/login.feature')?.escenarios.map((escenario) => escenario.nombre), ['A', 'B']);
  assert.equal(grupos.get('R1/pagos/pagos.feature')?.navegador, 'Chrome 140');
});

test('un test sin evidencia guardada no rompe el reporter', () => {
  const reporter = new ReporterPdf({ carpetaEvidencia: directorioTemporal() });
  reporter.onTestEnd({ id: 'omitido' } as TestCase, { retry: 0 } as TestResult);
  assert.equal(reporter.escenariosPorFeature().size, 0);
});

test('los ejemplos de un esquema llevan el nombre del esquema', () => {
  assert.equal(nombreDelEscenario({ title: 'Iniciar sesión', titlePath: ['login.feature.spec.js', 'login', 'Iniciar sesión'] }),
    'Iniciar sesión');
  assert.equal(nombreDelEscenario({ title: 'Example #2', titlePath: ['carga.feature.spec.js', 'carga', 'Cargar <formato>', 'Example #2'] }),
    'Cargar <formato> - Example #2');
});

test('Allure agrupa por requerimiento y módulo', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'allure-grupos-'));
  fs.writeFileSync(path.join(carpeta, 'a-result.json'), JSON.stringify({ labels: [{ name: 'tag', value: 'CP1' }, { name: 'suite', value: 'src\\features\\R1\\salas\\crear.feature.spec.js' }, { name: 'subSuite', value: 'Crear' }] }));

  agruparPorRequerimiento(carpeta);

  const { labels } = JSON.parse(fs.readFileSync(path.join(carpeta, 'a-result.json'), 'utf-8'));
  assert.deepEqual(labels, [{ name: 'tag', value: 'CP1' }, { name: 'parentSuite', value: 'R1' }, { name: 'suite', value: 'salas' }, { name: 'subSuite', value: 'crear' }]);
  fs.rmSync(carpeta, { recursive: true, force: true });
});
