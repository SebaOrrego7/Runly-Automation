import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DIR_RESULTADOS_ALLURE } from '../config/config';

const RAIZ = process.cwd();
const PAQUETES = path.join(RAIZ, 'node_modules');
const ANALITICA = /<script async src="https:\/\/www\.googletagmanager\.com\/.*?gtag\('config'.*?<\/script>/s;

// Agrupa Allure por requerimiento y módulo en vez de la ruta del spec generado.
export function agruparPorRequerimiento(directorio: string): void {
  for (const nombre of fs.readdirSync(directorio).filter((archivo) => archivo.endsWith('-result.json'))) {
    const ruta = path.join(directorio, nombre);
    const resultado = JSON.parse(fs.readFileSync(ruta, 'utf-8')) as { labels?: Array<{ name: string; value: string }> };
    const suite = resultado.labels?.find((etiqueta) => etiqueta.name === 'suite');
    const partes = /features[\\/](.+)\.feature\.spec\.js$/.exec(suite?.value ?? '')?.[1].split(/[\\/]/);
    if (!partes || !resultado.labels) continue;
    const feature = partes.pop()!;
    resultado.labels = [
      ...resultado.labels.filter((etiqueta) => !['parentSuite', 'suite', 'subSuite'].includes(etiqueta.name)),
      ...[['parentSuite', partes[0]], ['suite', partes.slice(1).join(' / ')], ['subSuite', feature]]
        .filter(([, valor]) => valor).map(([name, value]) => ({ name, value: value! })),
    ];
    fs.writeFileSync(ruta, JSON.stringify(resultado));
  }
}

// Los avisos van por stderr: con la extensión de VS Code la salida estándar es solo para sus mensajes.
// Reporte Allure con la vista de Allure 2 (un solo HTML): es Node puro, no necesita Java.
function generarAllure(): boolean {
  const salida = path.join(RAIZ, 'target', 'otros', 'allure', 'reporte');
  fs.rmSync(salida, { recursive: true, force: true });
  const generado = spawnSync(process.execPath, [
    path.join(PAQUETES, 'allure', 'cli.js'), 'generate', DIR_RESULTADOS_ALLURE,
  ], { cwd: RAIZ, stdio: ['inherit', 2, 2] });
  return generado.status === 0 && copiar(path.join(salida, 'index.html'), 'Reporte-Allure.html');
}

// Copia el reporte a target/ quitando la analítica de Google que Allure incluye (no se puede
// desactivar por configuración).
function copiar(origen: string, nombre: string): boolean {
  if (!fs.existsSync(origen)) return false;
  const destino = path.join(RAIZ, 'target', nombre);
  fs.writeFileSync(destino, fs.readFileSync(origen, 'utf-8').replace(ANALITICA, ''), 'utf-8');
  console.error(`Reporte Allure: ${destino}`);
  return true;
}

export function generarReporte(): void {
  if (!fs.existsSync(path.join(RAIZ, DIR_RESULTADOS_ALLURE))) {
    console.error('No hay resultados de Allure para generar el reporte.');
    return;
  }
  agruparPorRequerimiento(path.join(RAIZ, DIR_RESULTADOS_ALLURE));
  if (!generarAllure()) console.error('No se pudo generar el reporte Allure.');
}

if (require.main === module) {
  generarReporte();
}
