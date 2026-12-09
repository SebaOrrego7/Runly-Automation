import { crc32 } from 'node:zlib';

function zipSinCompresion(archivos: Record<string, string>): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let posicion = 0;
  for (const [nombre, contenido] of Object.entries(archivos)) {
    const datos = Buffer.from(contenido, 'utf-8');
    const nombreBytes = Buffer.from(nombre, 'utf-8');
    const suma = crc32(datos);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(suma, 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombreBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(suma, 16);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombreBytes.length, 28);
    central.writeUInt32LE(posicion, 42);
    locales.push(local, nombreBytes, datos);
    centrales.push(central, nombreBytes);
    posicion += local.length + nombreBytes.length + datos.length;
  }
  const directorio = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(archivos).length, 8);
  fin.writeUInt16LE(Object.keys(archivos).length, 10);
  fin.writeUInt32LE(directorio.length, 12);
  fin.writeUInt32LE(posicion, 16);
  return Buffer.concat([...locales, directorio, fin]);
}

function escaparXml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function excelDePrueba(filas: string[][]): Buffer {
  const columnas = 'ABCDEFGHIJ';
  const filasXml = filas.map((fila, indiceFila) => `<row r="${indiceFila + 1}">${fila.map((valor, indiceColumna) =>
    `<c r="${columnas[indiceColumna]}${indiceFila + 1}" t="inlineStr"><is><t>${escaparXml(valor)}</t></is></c>`).join('')}</row>`).join('');
  return zipSinCompresion({
    'xl/workbook.xml': '<workbook><sheets><sheet name="Casos" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${filasXml}</sheetData></worksheet>`,
  });
}
