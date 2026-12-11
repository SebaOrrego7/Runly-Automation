import * as fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';

export interface Fila {
  numero: number;
  celdas: Array<[columna: string, valor: string]>;
}

export interface Hoja {
  nombre: string;
  leerFilas: () => Fila[];
}

export function entradasZip(zip: Buffer): Map<string, () => Buffer> {
  const finDirectorio = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (finDirectorio < 0) throw new Error('El archivo no es un .zip válido.');
  const archivos = new Map<string, () => Buffer>();
  let posicion = zip.readUInt32LE(finDirectorio + 16);
  for (let numero = 0; numero < zip.readUInt16LE(finDirectorio + 10); numero++) {
    const utf8 = (zip.readUInt16LE(posicion + 8) & 0x0800) !== 0;
    const metodo = zip.readUInt16LE(posicion + 10);
    const tamano = zip.readUInt32LE(posicion + 20);
    const largoNombre = zip.readUInt16LE(posicion + 28);
    const inicioLocal = zip.readUInt32LE(posicion + 42);
    const nombre = zip.toString(utf8 ? 'utf-8' : 'latin1', posicion + 46, posicion + 46 + largoNombre);
    archivos.set(nombre, () => {
      const inicio = inicioLocal + 30 + zip.readUInt16LE(inicioLocal + 26) + zip.readUInt16LE(inicioLocal + 28);
      const datos = zip.subarray(inicio, inicio + tamano);
      return metodo === 0 ? datos : inflateRawSync(datos);
    });
    posicion += 46 + largoNombre + zip.readUInt16LE(posicion + 30) + zip.readUInt16LE(posicion + 32);
  }
  return archivos;
}

function descomprimir(ruta: string): Map<string, () => string> {
  let entradas: Map<string, () => Buffer>;
  try {
    entradas = entradasZip(fs.readFileSync(ruta));
  } catch {
    throw new Error(`El archivo no es un Excel .xlsx válido: ${ruta}`);
  }
  return new Map([...entradas].map(([nombre, leer]) => [nombre, () => leer().toString('utf-8')]));
}

function decodificar(texto: string): string {
  return texto.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_coincidencia, codigo) => String.fromCodePoint(Number(codigo))).replace(/&amp;/g, '&');
}

function textoDe(xml: string): string {
  return decodificar([...xml.matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map((coincidencia) => coincidencia[1]).join(''));
}

function atributo(etiqueta: string, nombre: string): string {
  return decodificar(new RegExp(`\\b${nombre}="([^"]*)"`).exec(etiqueta)?.[1] ?? '');
}

function textoDelCsv(datos: Buffer): string {
  if (datos[0] === 0xff && datos[1] === 0xfe) return new TextDecoder('utf-16le').decode(datos);
  if (datos[0] === 0xfe && datos[1] === 0xff) return new TextDecoder('utf-16be').decode(datos);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(datos);
  } catch {
    return new TextDecoder('windows-1252').decode(datos);
  }
}

const letraDeColumna = (indice: number): string => (indice >= 26 ? letraDeColumna(Math.floor(indice / 26) - 1) : '') + String.fromCharCode(65 + (indice % 26));

function filasDelCsv(texto: string): Fila[] {
  const encabezado = texto.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
  const separador = [';', '\t', ','].sort((uno, otro) => encabezado.split(otro).length - encabezado.split(uno).length)[0];
  const registros: string[][] = [[]];
  let valor = '';
  let entreComillas = false;
  for (let posicion = 0; posicion < texto.length; posicion++) {
    const letra = texto[posicion];
    if (entreComillas) {
      if (letra !== '"') valor += letra;
      else if (texto[posicion + 1] === '"') valor += texto[++posicion];
      else entreComillas = false;
    } else if (letra === '"' && !valor) entreComillas = true;
    else if (letra === separador || letra === '\n') {
      registros[registros.length - 1].push(valor);
      valor = '';
      if (letra === '\n') registros.push([]);
    } else if (letra !== '\r') valor += letra;
  }
  registros[registros.length - 1].push(valor);
  return registros.map((registro, indice) => ({
    numero: indice + 1,
    celdas: registro.map((celda, columna): [string, string] => [letraDeColumna(columna), celda.replace(/\r\n/g, '\n').trim()]).filter(([, celda]) => celda !== ''),
  })).filter((fila) => fila.celdas.length > 0);
}

export function leerHojas(ruta: string): Hoja[] {
  if (/\.csv$/i.test(ruta)) return [{ nombre: 'Casos', leerFilas: () => filasDelCsv(textoDelCsv(fs.readFileSync(ruta))) }];
  const archivos = descomprimir(ruta);
  const leer = (nombre: string): string => (archivos.get(nombre)?.() ?? '').replace(/<(\/?)[A-Za-z][\w.]*:(?=(?:sheet|sheets|sheetData|row|c|v|is|t|r|si)\b)/g, '<$1');
  const compartidos = [...leer('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((coincidencia) => textoDe(coincidencia[1]));
  const destinos = new Map([...leer('xl/_rels/workbook.xml.rels').matchAll(/<Relationship [^>]*>/g)]
    .map((coincidencia) => [atributo(coincidencia[0], 'Id'), atributo(coincidencia[0], 'Target')]));

  const leerFilas = (destino: string): Fila[] => {
    const filas: Fila[] = [];
    let numero = 0;
    for (const fila of leer(destino).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      numero = Number(atributo(fila[1], 'r')) || numero + 1;
      const celdas: Fila['celdas'] = [];
      let indice = -1;
      for (const celda of (fila[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const [, atributos, cuerpo = ''] = celda;
        const letras = /^[A-Z]+/.exec(atributo(atributos, 'r'))?.[0];
        indice = letras ? [...letras].reduce((total, letra) => total * 26 + letra.charCodeAt(0) - 64, 0) - 1 : indice + 1;
        const columna = letras ?? letraDeColumna(indice);
        const crudo = /<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1] ?? '';
        let valor = decodificar(crudo);
        if (atributos.includes('t="s"')) valor = compartidos[Number(crudo)] ?? '';
        if (atributos.includes('t="inlineStr"')) valor = textoDe(cuerpo);
        if (valor.trim() !== '') celdas.push([columna, valor.trim()]);
      }
      if (celdas.length > 0) filas.push({ numero, celdas });
    }
    return filas;
  };

  return [...leer('xl/workbook.xml').matchAll(/<sheet [^>]*>/g)].map((coincidencia) => {
    const destino = (destinos.get(atributo(coincidencia[0], 'r:id')) ?? '').replace(/^\/?(xl\/)?/, 'xl/');
    return { nombre: atributo(coincidencia[0], 'name'), leerFilas: () => leerFilas(destino) };
  });
}
