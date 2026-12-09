import * as fs from 'node:fs';
import * as path from 'node:path';

export const DIR_PLANTILLA = fs.existsSync(path.join(__dirname, 'plantilla')) ? path.join(__dirname, 'plantilla') : path.join(__dirname, '..', '..', '..', 'plantilla');

const NO_COPIAR = ['src/pruebas', 'package.json', 'gitignore'];

function archivos(carpeta: string, relativa = ''): string[] {
  return fs.readdirSync(path.join(carpeta, relativa), { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.posix.join(relativa.split(path.sep).join('/'), entrada.name);
    if (NO_COPIAR.includes(ruta)) return [];
    return entrada.isDirectory() ? archivos(carpeta, ruta) : [ruta];
  });
}

function unirPackage(origen: string, destino: string): boolean {
  const plantilla = JSON.parse(fs.readFileSync(origen, 'utf-8')) as Record<string, Record<string, string>>;
  if (!fs.existsSync(destino)) {
    fs.writeFileSync(destino, `${JSON.stringify(plantilla, null, 2)}\n`);
    return true;
  }
  const actual = JSON.parse(fs.readFileSync(destino, 'utf-8')) as Record<string, Record<string, string>>;
  let cambio = false;
  for (const seccion of ['scripts', 'devDependencies']) {
    actual[seccion] ??= {};
    for (const [nombre, valor] of Object.entries(plantilla[seccion] ?? {})) {
      if (actual[seccion][nombre] === undefined) {
        actual[seccion][nombre] = valor;
        cambio = true;
      }
    }
  }
  if (cambio) fs.writeFileSync(destino, `${JSON.stringify(actual, null, 2)}\n`);
  return cambio;
}

function unirGitignore(origen: string, destino: string): void {
  const nuevas = fs.readFileSync(origen, 'utf-8').split(/\r?\n/).filter(Boolean);
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf-8') : '';
  const existentes = new Set(actual.split(/\r?\n/));
  const faltan = nuevas.filter((linea) => !existentes.has(linea));
  if (faltan.length) fs.writeFileSync(destino, `${actual}${actual && !actual.endsWith('\n') ? '\n' : ''}${faltan.join('\n')}\n`);
}

export function copiarPlantilla(origen: string, destino: string): { copiados: string[]; omitidos: string[]; instalar: boolean } {
  const copiados: string[] = [];
  const omitidos: string[] = [];
  for (const relativa of archivos(origen)) {
    const salida = path.join(destino, relativa);
    if (fs.existsSync(salida)) {
      omitidos.push(relativa);
      continue;
    }
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.copyFileSync(path.join(origen, relativa), salida);
    copiados.push(relativa);
  }
  const instalar = unirPackage(path.join(origen, 'package.json'), path.join(destino, 'package.json'));
  unirGitignore(path.join(origen, 'gitignore'), path.join(destino, '.gitignore'));
  return { copiados, omitidos, instalar };
}
