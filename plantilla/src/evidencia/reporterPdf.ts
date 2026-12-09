import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { get } from '../config/config';
import { ARCHIVO_EVIDENCIA, CARPETA_EVIDENCIA, directorioEvidencia, leerEvidencia } from './evidenciaEscenario';
import { generarReporte } from './generarReporte';
import { generarPdfsPorFeature, type ResultadosDelFeature } from './pdfPorFeature';

export default class ReporterPdf implements Reporter {
  private readonly grupos = new Map<string, ResultadosDelFeature>();
  private readonly carpetaEvidencia: string;

  constructor(opciones: { carpetaEvidencia?: string } = {}) {
    this.carpetaEvidencia = opciones.carpetaEvidencia ?? CARPETA_EVIDENCIA;
  }

  onTestEnd(prueba: TestCase, resultado: TestResult): void {
    const rutaJson = path.join(directorioEvidencia(prueba.id, resultado.retry, this.carpetaEvidencia), ARCHIVO_EVIDENCIA);
    if (!fs.existsSync(rutaJson)) return;
    try {
      const { rutaFeature, navegador, escenario } = leerEvidencia(rutaJson);
      const grupo = this.grupos.get(rutaFeature) ?? { navegador, escenarios: [] };
      grupo.escenarios.push(escenario);
      this.grupos.set(rutaFeature, grupo);
    } catch (error) {
      console.error('No se pudo leer la evidencia del escenario:', error);
    }
  }

  escenariosPorFeature(): Map<string, ResultadosDelFeature> {
    return this.grupos;
  }

  async onEnd(): Promise<void> {
    if (get('pdf', 'true').toLowerCase() !== 'false') await generarPdfsPorFeature(this.grupos);
    if (get('allure', 'true').toLowerCase() !== 'false') generarReporte();
  }

  printsToStdio(): boolean {
    return false;
  }
}
