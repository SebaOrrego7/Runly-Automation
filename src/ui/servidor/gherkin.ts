import type { CasoExcel } from './planilla';

export type PalabraPaso = 'Given' | 'When' | 'Then' | 'And' | 'But';

export interface Paso {
  palabra: PalabraPaso;
  texto: string;
}

export interface Ejemplos {
  encabezados: string[];
  filas: string[][];
}

export interface EscenarioEditable {
  nombre: string;
  tags: string[];
  comando?: string;
  tipo: 'Scenario' | 'Scenario Outline';
  pasos: Paso[];
  ejemplos?: Ejemplos;
}

export interface FeatureEditable {
  nombre: string;
  descripcion: string;
  tags: string[];
  antecedentes?: Paso[];
  escenarios: EscenarioEditable[];
}

export interface SoloTexto {
  soloTexto: true;
  motivo: string;
}

const PALABRAS: PalabraPaso[] = ['Given', 'When', 'Then', 'And', 'But'];
const ANCHO_PALABRA = 6;

function celdas(linea: string): string[] {
  return linea.replace(/^\|/, '').replace(/\|$/, '').split('|').map((celda) => celda.trim());
}

export function analizarFeature(texto: string): { feature: FeatureEditable; motivo: string | null } {
  const feature: FeatureEditable = { nombre: '', descripcion: '', tags: [], escenarios: [] };
  let motivo: string | null = null;
  const marcar = (razon: string): void => {
    motivo ??= razon;
  };
  let tagsPendientes: string[] = [];
  let comandoPendiente: string | undefined;
  let destino: Paso[] | null = null;
  let escenario: EscenarioEditable | null = null;
  let enEjemplos = false;
  let enDescripcion = false;
  const descripcion: string[] = [];

  for (const lineaOriginal of texto.replace(/\r\n/g, '\n').split('\n')) {
    const linea = lineaOriginal.trim();
    if (linea === '') continue;
    if (/^#\s*language/i.test(linea)) {
      marcar('Está escrito en otro idioma de Gherkin.');
      continue;
    }
    if (linea.startsWith('#')) {
      const comando = /^#\s*(npm .*)$/.exec(linea);
      if (comando) comandoPendiente = comando[1];
      else marcar('Tiene comentarios que el editor por pasos no conserva.');
      continue;
    }
    if (linea.startsWith('@')) {
      tagsPendientes.push(...linea.split(/\s+/).filter(Boolean));
      enDescripcion = false;
      continue;
    }
    const encabezado = /^(Feature|Background|Scenario Outline|Scenario Template|Scenario|Example|Examples|Rule):\s*(.*)$/.exec(linea);
    if (encabezado) {
      const [, palabra, nombre] = encabezado;
      enDescripcion = false;
      enEjemplos = false;
      if (palabra === 'Feature') {
        feature.nombre = nombre;
        feature.tags = tagsPendientes;
        enDescripcion = true;
      } else if (palabra === 'Background') {
        feature.antecedentes = [];
        destino = feature.antecedentes;
        escenario = null;
      } else if (palabra === 'Examples') {
        if (!escenario || escenario.ejemplos || nombre || tagsPendientes.length > 0) marcar('Tiene varias tablas de ejemplos o ejemplos con nombre.');
        if (escenario) escenario.ejemplos = { encabezados: [], filas: [] };
        enEjemplos = true;
      } else if (palabra === 'Rule') {
        marcar('Usa Rule.');
      } else {
        escenario = {
          nombre, tags: tagsPendientes, tipo: palabra === 'Scenario' || palabra === 'Example' ? 'Scenario' : 'Scenario Outline', pasos: [],
        };
        if (comandoPendiente) escenario.comando = comandoPendiente;
        feature.escenarios.push(escenario);
        destino = escenario.pasos;
      }
      tagsPendientes = [];
      comandoPendiente = undefined;
      continue;
    }
    if (linea.startsWith('|')) {
      if (enEjemplos && escenario?.ejemplos) {
        if (escenario.ejemplos.encabezados.length === 0) escenario.ejemplos.encabezados = celdas(linea);
        else escenario.ejemplos.filas.push(celdas(linea));
      } else marcar('Tiene tablas de datos en los pasos.');
      continue;
    }
    if (linea.startsWith('"""') || linea.startsWith('```')) {
      marcar('Tiene textos de varias líneas en los pasos.');
      continue;
    }
    const paso = /^(\S+)\s+(.*)$/.exec(linea);
    if (paso && PALABRAS.includes(paso[1] as PalabraPaso) && destino) {
      destino.push({ palabra: paso[1] as PalabraPaso, texto: paso[2].trim() });
      continue;
    }
    if (enDescripcion) {
      descripcion.push(linea);
      continue;
    }
    if (paso?.[1] === '*') marcar('Usa * como palabra de paso.');
    else if (motivo === null) marcar(`No se reconoce la línea: ${linea}`);
  }
  feature.descripcion = descripcion.join('\n');
  if (!feature.nombre) marcar('No tiene la línea Feature.');
  return { feature, motivo };
}

export function leerFeature(texto: string): FeatureEditable | SoloTexto {
  const { feature, motivo } = analizarFeature(texto);
  return motivo ? { soloTexto: true, motivo } : feature;
}

function escribirPasos(pasos: Paso[]): string[] {
  return pasos.map((paso) => `    ${paso.palabra.padEnd(ANCHO_PALABRA)}${paso.texto}`);
}

function escribirTabla(filas: string[][]): string[] {
  const anchos = filas[0].map((_celda, indice) => Math.max(...filas.map((fila) => (fila[indice] ?? '').length)));
  return filas.map((fila) => `      | ${anchos.map((ancho, indice) => (fila[indice] ?? '').padEnd(ancho)).join(' | ')} |`);
}

export function escribirFeature(feature: FeatureEditable): string {
  const lineas: string[] = [];
  if (feature.tags.length > 0) lineas.push(feature.tags.join(' '));
  lineas.push(`Feature: ${feature.nombre}`, '');
  if (feature.descripcion.trim()) {
    lineas.push(...feature.descripcion.trim().split('\n').map((linea) => `  ${linea.trim()}`), '');
  }
  if (feature.antecedentes && feature.antecedentes.length > 0) {
    lineas.push('  Background:', ...escribirPasos(feature.antecedentes), '');
  }
  for (const escenario of feature.escenarios) {
    if (escenario.comando) lineas.push(`  #${escenario.comando}`);
    if (escenario.tags.length > 0) lineas.push(`  ${escenario.tags.join(' ')}`);
    lineas.push(`  ${escenario.tipo}: ${escenario.nombre}`, '', ...escribirPasos(escenario.pasos));
    if (escenario.ejemplos && escenario.ejemplos.encabezados.length > 0) {
      lineas.push('', '    Examples:', ...escribirTabla([escenario.ejemplos.encabezados, ...escenario.ejemplos.filas]));
    }
    lineas.push('');
  }
  while (lineas.length > 0 && lineas[lineas.length - 1] === '') lineas.pop();
  return `${lineas.join('\n')}\n`;
}

function palabrasSinTildes(texto: string): string[] {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);
}

export function camelCase(texto: string): string {
  return palabrasSinTildes(texto)
    .map((palabra, indice) => indice === 0 ? palabra.toLowerCase() : palabra[0].toUpperCase() + palabra.slice(1).toLowerCase())
    .join('');
}

function lineasDePasos(texto: string): string[] {
  return texto.split(/\r?\n/)
    .map((linea) => linea.replace(/^\s*(\d+[.)-]|[-•*])\s*/, '').trim())
    .filter(Boolean);
}

export type Estructura = 'modulos' | 'planes';

export function nuevoEscenarioDesdeCaso(caso: CasoExcel, requerimiento: string, modulo: string, estructura: Estructura = 'modulos', ocupada: (ruta: string) => boolean = () => false): { ruta: string; texto: string } {
  const moduloCamel = camelCase(modulo) || 'general';
  const tagModulo = `@${moduloCamel[0].toUpperCase()}${moduloCamel.slice(1)}`;
  const acciones = lineasDePasos(caso.pasos);
  const pasos: Paso[] = acciones.map((texto, indice) => ({ palabra: indice === 0 ? 'Given' : 'When', texto }));
  for (const [indice, texto] of lineasDePasos(caso.esperado).entries()) {
    pasos.push({ palabra: indice === 0 ? 'Then' : 'And', texto });
  }
  const nombre = caso.nombre || caso.id;
  const comando = `npm test -- --tags "@${caso.id}"`;
  if (estructura === 'planes') {
    const feature: FeatureEditable = {
      nombre,
      descripcion: '',
      tags: [],
      escenarios: [{ nombre, tags: [`@${caso.id}`, tagModulo, `@${requerimiento}`], comando, tipo: 'Scenario', pasos }],
    };
    return {
      ruta: `src/features/${requerimiento}/${moduloCamel}/${camelCase(nombre) || caso.id.toLowerCase()}.feature`,
      texto: escribirFeature(feature),
    };
  }
  const idLimpio = caso.id.replace(/[^\w-]/g, '') || camelCase(nombre) || 'caso';
  const rutaDe = (carpeta: string): string => `src/features/${moduloCamel}/${carpeta}/${carpeta}.feature`;
  const carpeta = ocupada(rutaDe(idLimpio)) ? `${requerimiento}-${idLimpio}` : idLimpio;
  const feature: FeatureEditable = {
    nombre: `${caso.id} - ${nombre}`,
    descripcion: '',
    tags: [tagModulo, `@${caso.id}`, `@${requerimiento}`],
    escenarios: [{ nombre, tags: [], comando, tipo: 'Scenario', pasos }],
  };
  return { ruta: rutaDe(carpeta), texto: escribirFeature(feature) };
}
