import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import { casosValidados, listarFormatos, textoDeDocx } from '../ui/servidor/formatos';
import { carpetaDelRequerimiento, leerCasos } from '../ui/servidor/planilla';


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

test('el texto de un Word conserva párrafos y filas de tabla', () => {
  const xml = '<w:document><w:p><w:r><w:t>CP01 &amp; login</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:t>1</w:t></w:p></w:tc><w:tc><w:p><w:t>Abrir</w:t></w:p></w:tc></w:tr></w:tbl></w:document>';
  const texto = textoDeDocx(zipSinComprimir([['word/document.xml', xml]]));
  assert.match(texto, /^CP01 & login\n/);
  assert.match(texto, /1\n \| Abrir/);
  assert.throws(() => textoDeDocx(zipSinComprimir([['otro.xml', '']])), /Word/);
});

test('las recetas base existen y una receta local con el mismo nombre la reemplaza', () => {
  const base = listarFormatos();
  assert.ok(['tabla-de-casos', 'criterios-gherkin', 'lista-de-pasos'].every((id) => base.some((formato) => formato.id === id && formato.origen === 'base')));
  const carpeta = path.join(process.cwd(), '.runly', 'formatos');
  const archivo = path.join(carpeta, 'tabla-de-casos.md');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(archivo, '---\nnombre: Mi tabla\ndescripcion: propia\n---\n');
  try {
    const lista = listarFormatos();
    assert.equal(lista.filter((formato) => formato.id === 'tabla-de-casos').length, 1);
    assert.equal(lista.find((formato) => formato.id === 'tabla-de-casos')?.origen, 'local');
  } finally {
    fs.rmSync(archivo, { force: true });
  }
});

test('los casos que devuelve Claude se limpian y se leen como los del Excel', () => {
  assert.deepEqual(casosValidados({ casos: [{ id: 'CP01', nombre: 'Login', pasos: ['1. a', '2. b'], esperado: '1. ok' }, { id: 'sin numero' }, null] }),
    [{ id: 'CP01', nombre: 'Login', pasos: '1. a\n2. b', esperado: '1. ok' }]);
  assert.deepEqual(casosValidados('basura'), []);
  const carpeta = carpetaDelRequerimiento('R9997');
  fs.mkdirSync(carpeta, { recursive: true });
  try {
    fs.writeFileSync(path.join(carpeta, 'casos.json'), JSON.stringify({ origen: 'Plan.pdf', casos: [{ id: 'CP01', nombre: 'Login', pasos: '1. a', esperado: 'ok' }] }));
    const lectura = leerCasos('R9997');
    assert.equal(lectura.archivo, 'Plan.pdf');
    assert.equal(lectura.casos.length, 1);
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});
