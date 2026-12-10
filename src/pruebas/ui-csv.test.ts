import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { leerHojas } from '../../plantilla/src/utilidades/xlsx';
import { casosDelExcel } from '../ui/servidor/planilla';

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'csv-'));
const escribir = (nombre: string, contenido: Buffer): string => {
  fs.writeFileSync(path.join(carpeta, nombre), contenido);
  return path.join(carpeta, nombre);
};

test('lee un CSV con punto y coma, comillas y saltos de línea dentro de una celda', () => {
  const ruta = escribir('casos.csv', Buffer.from('﻿ID;Nombre;Pasos;Resultado esperado\r\nCP001;"Entrar; con ""clave""";"1. Abrir\r\n2. Ingresar";Ve el inicio\r\n\r\nCP002;Salir;1. Salir;Ve el ingreso\r\n', 'utf-8'));

  const { casos } = casosDelExcel(ruta);

  assert.deepEqual(casos.map((caso) => [caso.id, caso.nombre, caso.pasos, caso.esperado]), [
    ['CP001', 'Entrar; con "clave"', '1. Abrir\n2. Ingresar', 'Ve el inicio'],
    ['CP002', 'Salir', '1. Salir', 'Ve el ingreso'],
  ]);
});

test('lee un CSV con comas guardado por Excel sin UTF-8', () => {
  const ruta = escribir('antiguo.csv', Buffer.from('ID,Nombre\nCP001,Sesión válida\n', 'latin1'));

  assert.deepEqual(leerHojas(ruta)[0].leerFilas(), [
    { numero: 1, celdas: [['A', 'ID'], ['B', 'Nombre']] },
    { numero: 2, celdas: [['A', 'CP001'], ['B', 'Sesión válida']] },
  ]);
  fs.rmSync(carpeta, { recursive: true, force: true });
});
