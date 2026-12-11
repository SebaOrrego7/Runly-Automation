import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { casosDelExcel } from '../ui/servidor/planilla';

const leer = (contenido: Buffer) => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'planes-'));
  fs.writeFileSync(path.join(carpeta, 'plan.csv'), contenido);
  const { casos } = casosDelExcel(path.join(carpeta, 'plan.csv'));
  fs.rmSync(carpeta, { recursive: true, force: true });
  return casos;
};

test('entiende encabezados en inglés y el texto Unicode que guarda Excel', () => {
  const [caso] = leer(Buffer.from('\ufeffTest Case ID\tTitle\tSteps\tExpected Result\r\nCP1\tAutenticación\tOpen\tHome\r\n', 'utf16le'));
  assert.deepEqual(caso, { id: 'CP1', nombre: 'Autenticación', pasos: 'Open', esperado: 'Home' });
});

test('el ID repetido en cada paso es un solo caso, y dos casos con el mismo ID no chocan', () => {
  const casos = leer(Buffer.from('ID;Nombre;Pasos;Se espera que\r\nCP1;Ingresar;Abrir;Login\r\nCP1;;Entrar;Inicio\r\nCP1;Salir;Cerrar;Login\r\n'));
  assert.deepEqual(casos.map((caso) => [caso.id, caso.pasos]), [['CP1', 'Abrir\nEntrar'], ['CP1-2', 'Cerrar']]);
});
