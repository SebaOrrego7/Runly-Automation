import { zip } from './archivosDeOficina';
import { type CasoDocumentado, conclusion, frase, motivoCorto, type PlanDocumentado } from './documentacion';

const ANCHO_UTIL = 6_120_000;
const ALTO_MAXIMO = 3_100_000;
const COLORES: Record<string, { color: string; fondo: string }> = {
  Aprobado: { color: '0F7A4D', fondo: 'E6F6EE' },
  Falló: { color: 'B3261E', fondo: 'FDECEA' },
};
const NEUTRO = { color: '5F5A6B', fondo: 'F1EFF4' };
const tono = (resultado: string) => COLORES[resultado] ?? NEUTRO;

const xml = (texto: string): string => texto.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Letra {
  tamano?: number;
  color?: string;
  negrita?: boolean;
}

function texto(contenido: string, { tamano, color, negrita }: Letra = {}): string {
  const formato = `${negrita ? '<w:b/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${tamano ? `<w:sz w:val="${tamano * 2}"/>` : ''}`;
  return contenido.split(/\r?\n/).map((linea, indice) => `<w:r>${formato ? `<w:rPr>${formato}</w:rPr>` : ''}${indice ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(linea)}</w:t></w:r>`).join('');
}

function parrafo(contenido: string, { estilo, antes, despues, junto }: { estilo?: string; antes?: number; despues?: number; junto?: boolean } = {}): string {
  const formato = `${estilo ? `<w:pStyle w:val="${estilo}"/>` : ''}${junto ? '<w:keepNext/>' : ''}${antes !== undefined || despues !== undefined ? `<w:spacing${antes !== undefined ? ` w:before="${antes}"` : ''}${despues !== undefined ? ` w:after="${despues}"` : ''}/>` : ''}`;
  return `<w:p>${formato ? `<w:pPr>${formato}</w:pPr>` : ''}${contenido}</w:p>`;
}

const SALTO = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

function celda(contenido: string, ancho: number, fondo?: string): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${ancho}" w:type="dxa"/>${fondo ? `<w:shd w:val="clear" w:color="auto" w:fill="${fondo}"/>` : ''}</w:tcPr>${contenido}</w:tc>`;
}

function tabla(anchos: number[], filas: string[], borde = 'E3E0EA'): string {
  const lado = (nombre: string) => `<w:${nombre} w:val="single" w:sz="4" w:color="${borde}"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${anchos.reduce((suma, ancho) => suma + ancho, 0)}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(lado).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${anchos.map((ancho) => `<w:gridCol w:w="${ancho}"/>`).join('')}</w:tblGrid>${filas.map((fila) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${fila}</w:tr>`).join('')}</w:tbl>`;
}

export function medidas(datos: Buffer): { ancho: number; alto: number } {
  if (datos.length >= 24 && datos.readUInt32BE(0) === 0x89504e47) return { ancho: datos.readUInt32BE(16), alto: datos.readUInt32BE(20) };
  for (let posicion = 2; posicion + 9 < datos.length && datos[posicion] === 0xff; posicion += 2 + datos.readUInt16BE(posicion + 2)) {
    const marca = datos[posicion + 1];
    if (marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca)) return { alto: datos.readUInt16BE(posicion + 5), ancho: datos.readUInt16BE(posicion + 7) };
  }
  return { ancho: 16, alto: 9 };
}

function figura(numero: number, datos: Buffer): string {
  const { ancho, alto } = medidas(datos);
  let cx = ANCHO_UTIL;
  let cy = Math.round((ANCHO_UTIL * alto) / (ancho || 1));
  if (cy > ALTO_MAXIMO) {
    cx = Math.round((cx * ALTO_MAXIMO) / cy);
    cy = ALTO_MAXIMO;
  }
  return parrafo(`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${numero}" name="Captura ${numero}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${numero}" name="Captura ${numero}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img${numero}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln w="9525"><a:solidFill><a:srgbClr val="D9D5E1"/></a:solidFill></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`, { despues: 240 });
}

function portada(plan: PlanDocumentado): string {
  const total = (resultado: string) => plan.casos.filter((caso) => caso.resultado === resultado).length;
  const cifra = (nombre: string, resultado: string) => celda(
    parrafo(texto(String(total(resultado)), { tamano: 28, negrita: true, color: tono(resultado).color }), { despues: 0 })
    + parrafo(texto(nombre, { color: tono(resultado).color }), { despues: 0 }), 3210, tono(resultado).fondo);
  return parrafo(texto('runly', { tamano: 16, negrita: true, color: 'FF5B2E' }), { despues: 2600 })
    + parrafo(texto('Evidencia de pruebas', { tamano: 13, color: '5F5A6B' }), { despues: 120 })
    + parrafo(texto(plan.titulo), { estilo: 'Title' })
    + parrafo(texto(`${plan.requerimiento}   ${plan.fecha}`, { color: '5F5A6B' }), { despues: 2400 })
    + parrafo(texto(conclusion(plan).veredicto, { tamano: 18, negrita: true, color: tono(conclusion(plan).resultado).color }), { despues: 80 })
    + parrafo(texto(`${total('Aprobado')} de ${plan.casos.length} casos aprobados (${conclusion(plan).porcentaje} %)`, { tamano: 15, negrita: true }), { despues: 160 })
    + tabla([3210, 3210, 3210], [cifra('Aprobados', 'Aprobado') + cifra('Fallidos', 'Falló') + cifra('Sin ejecutar', 'Sin ejecutar')], 'FFFFFF');
}

function resumen(plan: PlanDocumentado): string {
  const anchos = [1200, 5030, 1400, 2000];
  const fila = (valores: string[], fondos: Array<string | undefined>, letras: Letra[]) => valores
    .map((valor, indice) => celda(parrafo(texto(valor, letras[indice]), { despues: 0 }), anchos[indice], fondos[indice])).join('');
  const cabecera: Letra = { negrita: true, color: 'FFFFFF' };
  const oscuro = ['16121F', '16121F', '16121F', '16121F'];
  const ambiente = plan.ambiente?.length
    ? parrafo(texto('Ambiente'), { estilo: 'Heading2' }) + tabla([2400, 7230], plan.ambiente.map(([nombre, valor]) => celda(parrafo(texto(nombre, { negrita: true }), { despues: 0 }), 2400, 'F6F4F9') + celda(parrafo(texto(valor), { despues: 0 }), 7230)))
    : '';
  const firma = (valores: string[], letra: Letra = {}) => valores.map((valor, indice) => celda(parrafo(texto(valor, letra), { antes: 120, despues: 120 }), [2400, 3030, 1800, 2400][indice])).join('');
  return parrafo(texto('Resumen'), { estilo: 'Heading1' })
    + parrafo(texto(conclusion(plan).texto, { tamano: 12, negrita: true }))
    + ambiente
    + parrafo(texto('Casos'), { estilo: 'Heading2' })
    + tabla(anchos, [
      fila(['ID', 'Caso', 'Duración', 'Resultado'], oscuro, [cabecera, cabecera, cabecera, cabecera]),
      ...plan.casos.map((caso) => fila([caso.id, caso.motivo ? `${caso.nombre}\n${motivoCorto(caso.motivo)}` : caso.nombre, caso.duracion ?? '', caso.resultado], [undefined, undefined, undefined, tono(caso.resultado).fondo], [{ color: '5F5A6B' }, {}, { color: '5F5A6B' }, { negrita: true, color: tono(caso.resultado).color }])),
    ])
    + parrafo(texto('Conformidad'), { estilo: 'Heading2' })
    + tabla([2400, 3030, 1800, 2400], [firma(['', 'Nombre', 'Fecha', 'Firma'], { negrita: true }), firma(['Ejecutado por', '', '', '']), firma(['Revisado por', '', '', ''])]);
}

function detalle(caso: CasoDocumentado, fotos: Buffer[]): string {
  const dato = (nombre: string, valor: string, fondo?: string) => celda(parrafo(texto(nombre, { negrita: true }), { despues: 0 }), 2400, fondo ?? 'F6F4F9') + celda(parrafo(texto(valor), { despues: 0 }), 7230, fondo);
  const datos = [
    dato('Resultado', caso.resultado, tono(caso.resultado).fondo),
    ...(caso.fecha ? [dato('Ejecutado', caso.fecha)] : []),
    ...(caso.duracion ? [dato('Duración', caso.duracion)] : []),
    ...(caso.esperado ? [dato('Se esperaba', caso.esperado)] : []),
    ...(caso.motivo ? [dato('Qué falló', caso.motivo, 'FDECEA')] : []),
  ];
  const pasos = caso.pasos.map((paso) => {
    const foto = /^data:image\/(?:png|jpe?g);base64,(.+)$/.exec(paso.captura)?.[1];
    const titulo = parrafo(texto(`${paso.numero}.  `, { negrita: true, color: 'FF5B2E' }) + texto(frase(paso.descripcion), { negrita: true }) + (paso.resultado ? texto(`   ${paso.resultado}`, { color: tono(paso.resultado).color, tamano: 9 }) : ''), { antes: 200, despues: 100, junto: Boolean(foto) });
    if (!foto) return titulo;
    fotos.push(Buffer.from(foto, 'base64'));
    return titulo + figura(fotos.length, fotos.at(-1)!);
  }).join('');
  return parrafo(texto(`${caso.id}  ${caso.nombre}`), { estilo: 'Heading1' }) + tabla([2400, 7230], datos) + parrafo(texto('Pasos'), { estilo: 'Heading2' }) + pasos;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const CABECERA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const RELACION = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function estilos(): string {
  const estilo = (id: string, nombre: string, tamano: number, extra = '', parrafoExtra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nombre}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>${parrafoExtra}</w:pPr><w:rPr><w:b/>${extra}<w:sz w:val="${tamano * 2}"/></w:rPr></w:style>`;
  return `${CABECERA}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/><w:color w:val="16121F"/><w:sz w:val="20"/><w:lang w:val="es-CL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${estilo('Title', 'Title', 32, '', '<w:spacing w:after="160" w:line="240" w:lineRule="auto"/>')}${estilo('Heading1', 'heading 1', 16, '', '<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="FF5B2E"/></w:pBdr><w:spacing w:before="0" w:after="240"/><w:outlineLvl w:val="0"/>')}${estilo('Heading2', 'heading 2', 12, '', '<w:spacing w:before="280" w:after="80"/><w:outlineLvl w:val="1"/>')}</w:styles>`;
}

export function documentoWord(plan: PlanDocumentado): Buffer {
  const fotos: Buffer[] = [];
  const casos = plan.casos.filter((caso) => caso.resultado !== 'Sin ejecutar').map((caso) => SALTO + detalle(caso, fotos)).join('');
  const cuerpo = portada(plan) + SALTO + resumen(plan) + casos;
  const extensiones = fotos.map((foto) => (foto.readUInt16BE(0) === 0xffd8 ? 'jpeg' : 'png'));
  const pie = `${CABECERA}<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="right"/></w:pPr>${texto(`${plan.requerimiento}   Página `, { color: '8A8594', tamano: 8 })}<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="8A8594"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`;
  const tipo = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  return zip({
    '[Content_Types].xml': `${CABECERA}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="${tipo}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${tipo}.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${tipo}.footer+xml"/></Types>`,
    '_rels/.rels': `${CABECERA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELACION}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${CABECERA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="estilos" Type="${RELACION}/styles" Target="styles.xml"/><Relationship Id="pie" Type="${RELACION}/footer" Target="footer1.xml"/>${extensiones.map((extension, indice) => `<Relationship Id="img${indice + 1}" Type="${RELACION}/image" Target="media/captura${indice + 1}.${extension}"/>`).join('')}</Relationships>`,
    'word/styles.xml': estilos(),
    'word/footer1.xml': pie,
    'word/document.xml': `${CABECERA}<w:document ${NS}><w:body>${cuerpo}<w:p/><w:sectPr><w:footerReference w:type="default" r:id="pie"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>`,
    ...Object.fromEntries(fotos.map((foto, indice) => [`word/media/captura${indice + 1}.${extensiones[indice]}`, foto])),
  });
}
