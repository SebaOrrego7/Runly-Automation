import { crc32 } from 'node:zlib';

export function zip(archivos: Record<string, string | Buffer>): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let posicion = 0;
  for (const [nombre, contenido] of Object.entries(archivos)) {
    const datos = Buffer.isBuffer(contenido) ? contenido : Buffer.from(contenido, 'utf-8');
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

const xml = (texto: string): string => texto.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function columna(indice: number): string {
  return indice < 26 ? String.fromCharCode(65 + indice) : columna(Math.floor(indice / 26) - 1) + columna(indice % 26);
}

export function excel(hoja: string, filas: string[][], anchos: number[]): Buffer {
  const celdas = filas.map((fila, f) => `<row r="${f + 1}">${fila.map((valor, c) =>
    `<c r="${columna(c)}${f + 1}" t="inlineStr" s="${f === 0 ? 1 : 2}"><is><t xml:space="preserve">${xml(valor.slice(0, 32000))}</t></is></c>`).join('')}</row>`).join('');
  const cabecera = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const principal = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relaciones = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const paquete = 'http://schemas.openxmlformats.org/package/2006';
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip({
    '[Content_Types].xml': `${cabecera}<Types xmlns="${paquete}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/></Types>`,
    '_rels/.rels': `${cabecera}<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${relaciones}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${cabecera}<workbook xmlns="${principal}" xmlns:r="${relaciones}"><sheets><sheet name="${xml(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${cabecera}<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${relaciones}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relaciones}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${cabecera}<styleSheet xmlns="${principal}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF16121F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${cabecera}<worksheet xmlns="${principal}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((ancho, i) => `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"/>`).join('')}</cols><sheetData>${celdas}</sheetData></worksheet>`,
  });
}

export function word(html: string): Buffer {
  const imagenes: Array<{ nombre: string; tipo: string; datos: string }> = [];
  const cuerpo = html.replace(/data:(image\/(png|jpe?g|gif));base64,([A-Za-z0-9+/=]+)/g, (_todo, tipo: string, extension: string, datos: string) => {
    const nombre = `imagen${imagenes.length + 1}.${extension}`;
    imagenes.push({ nombre, tipo, datos });
    return `file:///C:/runly/${nombre}`;
  }).replace(/<img /g, '<img width="600" ');
  const borde = 'runly-parte';
  const parte = (ubicacion: string, tipo: string, datos: string) => `--${borde}\r\nContent-Location: file:///C:/runly/${ubicacion}\r\nContent-Type: ${tipo}\r\nContent-Transfer-Encoding: base64\r\n\r\n${datos.replace(/.{76}/g, '$&\r\n')}\r\n`;
  return Buffer.from([
    `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${borde}"\r\n\r\n`,
    parte('documento.htm', 'text/html; charset="utf-8"', Buffer.from(cuerpo, 'utf-8').toString('base64')),
    ...imagenes.map((imagen) => parte(imagen.nombre, imagen.tipo, imagen.datos)),
    `--${borde}--\r\n`,
  ].join(''), 'utf-8');
}
