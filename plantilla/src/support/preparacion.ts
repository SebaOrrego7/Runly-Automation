import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { DIR_RESULTADOS_ALLURE, get } from '../config/config';
import { registrarAmbiente } from '../evidencia/allureEvidencia';
import { nombreDelCanal } from '../utilidades/navegador';

const CARPETAS_DE_CADA_EJECUCION = [
  path.join('target', 'otros', 'evidencia'),
  path.join('target', 'ui', 'capturas'),
];

export default function preparacion(): void {
  for (const carpeta of CARPETAS_DE_CADA_EJECUCION) {
    fs.rmSync(path.resolve(carpeta), { recursive: true, force: true });
  }
  if (get('allure', 'true').toLowerCase() === 'false') return;
  if (get('allure.limpiar', 'true').toLowerCase() !== 'false') {
    fs.rmSync(path.resolve(DIR_RESULTADOS_ALLURE), { recursive: true, force: true });
  }
  registrarAmbiente({
    'URL': get('app.url', ''),
    'Navegador': nombreDelCanal() === 'chromium' ? 'Chromium' : 'Chrome',
    'Sistema': get('evidencia.sistema', ''),
    'Ejecutor': get('evidencia.ejecutor', ''),
    'Ciclo de prueba': get('evidencia.ciclo', ''),
    'Node': process.version,
    'Playwright': require('@playwright/test/package.json').version,
    'Sistema operativo': `${os.type()} ${os.release()}`,
  });
}
