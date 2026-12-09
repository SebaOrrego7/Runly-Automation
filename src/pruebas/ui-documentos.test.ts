import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { extraerZip } from '../ui/servidor/documentos';

function zipSinComprimir(archivos: Array<[nombre: string, contenido: string]>): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let posicion = 0;
  for (const [nombre, contenido] of archivos) {
    const nombreBytes = Buffer.from(nombre, 'utf-8');
    const datos = Buffer.from(contenido, 'utf-8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombreBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombreBytes.length, 28);
    central.writeUInt32LE(posicion, 42);
    locales.push(local, nombreBytes, datos);
    centrales.push(central, nombreBytes);
    posicion += 30 + nombreBytes.length + datos.length;
  }
  const directorio = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(directorio.length, 12);
  fin.writeUInt32LE(posicion, 16);
  return Buffer.concat([...locales, directorio, fin]);
}

test('el zip del requerimiento se descomprime en su carpeta, con subcarpetas y sin salirse de ella', () => {
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'documentos-'));
  const zip = zipSinComprimir([
    ['R100/EVP.txt', 'evidencia'],
    ['R100/archivos/datos.txt', 'datos de carga'],
    ['R100/carpeta/', ''],
    ['../fuera.txt', 'no'],
    ['/absoluto.txt', 'no'],
  ]);
  const extraidos = extraerZip(zip, destino);
  assert.deepEqual(extraidos, ['R100/EVP.txt', 'R100/archivos/datos.txt']);
  assert.equal(fs.readFileSync(path.join(destino, 'R100', 'archivos', 'datos.txt'), 'utf-8'), 'datos de carga');
  assert.equal(fs.existsSync(path.join(destino, '..', 'fuera.txt')), false);
  fs.rmSync(destino, { recursive: true, force: true });
});

test('un archivo que no es zip se rechaza con un mensaje claro', () => {
  assert.throws(() => extraerZip(Buffer.from('hola'), os.tmpdir()), /no es un \.zip/);
});
