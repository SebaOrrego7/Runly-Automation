import * as path from 'node:path';
import { PdfFeatureReport, type ResultadoEscenario } from './pdfFeatureReport';

export interface ResultadosDelFeature {
  navegador: string;
  escenarios: ResultadoEscenario[];
}

export async function generarPdfsPorFeature(grupos: Map<string, ResultadosDelFeature>): Promise<void> {
  for (const [rutaFeature, { navegador, escenarios }] of grupos) {
    const nombreFeature = path.basename(rutaFeature);
    try {
      const ruta = path.join(process.cwd(), 'target', 'evidencias-pdf', rutaFeature, `${nombreFeature} - feature completo.pdf`);
      await new PdfFeatureReport(nombreFeature, navegador, escenarios).guardar(ruta);
    } catch (error) {
      console.error(`No se pudo generar el PDF completo de ${nombreFeature}:`, error);
    }
  }
}
