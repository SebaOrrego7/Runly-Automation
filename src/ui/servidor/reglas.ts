import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { type Enrutador, leerJson, responderJson } from './rutas';

export interface Reglas {
  apagadas: string[];
  propias: string[];
}

interface ReglaDeBase {
  id: string;
  texto: string;
  falta?: string;
  patron?: RegExp;
}

const DE_BASE: ReglaDeBase[] = [
  { id: 'sin-xpath', texto: 'No usar XPath', falta: 'usa XPath', patron: /['"`](xpath=|\(?\/\/[a-zA-Z*])/ },
  { id: 'sin-esperas', texto: 'Sin esperas fijas (waitForTimeout, sleep)', falta: 'usa una espera fija', patron: /\.waitForTimeout\(|new Promise\b.*setTimeout|\bsleep\(\s*\d/ },
  { id: 'por-rol', texto: 'Preferir getByRole y texto visible; #id si el elemento no tiene nombre' },
  { id: 'sin-comentarios', texto: 'Sin comentarios en el código ni en los .feature' },
  { id: 'nombres', texto: 'Nombres descriptivos en español, sin variables de una letra' },
];

const CODIGO = /\.[cm]?[jt]sx?$/i;

const archivo = (raiz: string) => path.join(raiz, 'target', 'runly', 'reglas.json');

function limpiar(datos: Partial<Reglas> | null | undefined): Reglas {
  const textos = (valor: unknown) => (Array.isArray(valor) ? valor.filter((item): item is string => typeof item === 'string') : []);
  return {
    apagadas: textos(datos?.apagadas).filter((id) => DE_BASE.some((regla) => regla.id === id)),
    propias: textos(datos?.propias).map((texto) => texto.replace(/\s+/g, ' ').trim().slice(0, 200)).filter(Boolean).slice(0, 20),
  };
}

export function leerReglas(raiz: string = RAIZ): Reglas {
  try {
    return limpiar(JSON.parse(fs.readFileSync(archivo(raiz), 'utf-8')));
  } catch {
    return limpiar(null);
  }
}

export function guardarReglas(datos: Partial<Reglas>, raiz: string = RAIZ): Reglas {
  const reglas = limpiar(datos);
  fs.mkdirSync(path.dirname(archivo(raiz)), { recursive: true });
  fs.writeFileSync(archivo(raiz), JSON.stringify(reglas, null, 2));
  return reglas;
}

const activas = (reglas: Reglas) => DE_BASE.filter((regla) => !reglas.apagadas.includes(regla.id));

export function instruccionDeReglas(raiz: string = RAIZ): string[] {
  const reglas = leerReglas(raiz);
  const lineas = [...activas(reglas).map((regla) => regla.texto), ...reglas.propias];
  return lineas.length ? [`Reglas del usuario para el código que escribas. Cúmplelas; si chocan con el estilo del proyecto, mandan ellas:\n${lineas.map((linea) => `- ${linea}`).join('\n')}`] : [];
}

export function incumplimientos(archivos: Array<{ ruta: string; texto: string; antes: string }>, raiz: string = RAIZ): string[] {
  const revisables = activas(leerReglas(raiz)).filter((regla) => regla.patron);
  return archivos.filter(({ ruta }) => CODIGO.test(ruta)).flatMap(({ ruta, texto, antes }) => {
    const previas = new Set(antes.split(/\r?\n/));
    return texto.split(/\r?\n/).flatMap((linea, indice) => (previas.has(linea) ? [] : revisables.filter((regla) => regla.patron!.test(linea)).map((regla) => `${ruta} línea ${indice + 1}: ${regla.falta}`)));
  });
}

export function registrarReglas(enrutador: Enrutador): void {
  const respuesta = (reglas: Reglas) => ({ ...reglas, base: DE_BASE.map(({ id, texto, patron }) => ({ id, texto, revisada: Boolean(patron) })) });
  enrutador.ruta('GET', '/api/reglas', (_pedido, res) => {
    responderJson(res, 200, respuesta(leerReglas()));
  });
  enrutador.ruta('PUT', '/api/reglas', async ({ req }, res) => {
    responderJson(res, 200, respuesta(guardarReglas(await leerJson<Partial<Reglas>>(req))));
  });
}
