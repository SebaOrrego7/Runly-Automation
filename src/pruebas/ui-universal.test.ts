import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { after, before, test } from 'node:test';
import { guardarDocumento, listarDocumentos } from '../ui/servidor/documentos';
import { leerCasos, requerimientoDelNombre } from '../ui/servidor/planilla';
import { excelDePrueba } from './excelDePrueba';

const PLAN = 'plan-universal-prueba';
const carpeta = path.resolve('planillas', PLAN);
const limpiar = (): void => fs.rmSync(carpeta, { recursive: true, force: true });

before(() => {
  limpiar();
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'casos.xlsx'), excelDePrueba([['N°', 'Título del caso de prueba', 'Pasos del caso de prueba'], ['1', 'Ingreso', '1. Entrar'], ['2', 'Consulta', '1. Buscar'], ['14', 'Salida', '1. Salir']]));
});

after(limpiar);

test('sin código R el plan toma su nombre del archivo, sin la fecha ni tildes', () => {
  assert.equal(requerimientoDelNombre('20261209-ABC-plan-pruebas-critico-ejemplo.xlsx'), 'ABC-plan-pruebas-critico-ejemplo');
  assert.equal(requerimientoDelNombre('Casos de Sesión (v2).xlsx'), 'Casos-de-Sesion-v2');
  assert.equal(requerimientoDelNombre('2026.xlsx'), 'plan');
  assert.equal(requerimientoDelNombre(`${'muy-largo-'.repeat(20)}.xlsx`).length <= 48, true);
});

test('con código R se sigue usando el código', () => {
  assert.equal(requerimientoDelNombre('r100_Casos.xlsx'), 'R100');
  assert.equal(requerimientoDelNombre('Plan R2500 final.xlsx'), 'R2500');
});

test('los casos numerados 1, 2, 3 quedan como CP001, CP002, CP003', () => {
  assert.deepEqual(leerCasos(PLAN).casos.map((caso) => caso.id), ['CP001', 'CP002', 'CP014']);
});

test('se pueden agregar documentos sueltos y Word o Excel quedan también como texto', () => {
  guardarDocumento(PLAN, 'datos.pdf', Buffer.from('pdf'));
  guardarDocumento(PLAN, '../usuarios.xlsx', excelDePrueba([['Usuario', 'Perfil'], ['ana', 'Ejecutor']]));
  assert.deepEqual(listarDocumentos(PLAN), ['datos.pdf', 'usuarios.xlsx', 'usuarios.xlsx.txt']);
  assert.match(fs.readFileSync(path.join(carpeta, 'documentos', 'usuarios.xlsx.txt'), 'utf8'), /ana\tEjecutor/);
});
