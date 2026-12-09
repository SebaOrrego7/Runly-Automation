import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DIR_RESULTADOS_ALLURE } from '../config/config';

const RAIZ = process.cwd();
const PAQUETES = path.join(RAIZ, 'node_modules');
const ANALITICA = /<script async src="https:\/\/www\.googletagmanager\.com\/.*?gtag\('config'.*?<\/script>/s;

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
  if (!generarAllure()) console.error('No se pudo generar el reporte Allure.');
}

if (require.main === module) {
  generarReporte();
}
