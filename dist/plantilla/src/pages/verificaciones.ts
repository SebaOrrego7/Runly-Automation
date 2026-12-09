import { AssertionError } from 'node:assert';
import type { PdfReportManager } from '../evidencia/pdfReportManager';

export interface MensajeValidacion {
  readonly paso: string;
  readonly ok: string;
  readonly falla: string;
}

export async function validar(pdfReport: PdfReportManager, mensaje: MensajeValidacion, condicion: boolean): Promise<void> {
  const descripcion = condicion ? mensaje.ok : mensaje.falla;
  await pdfReport.addWebReportImage(mensaje.paso, descripcion, condicion ? 'PASSED' : 'FAILED', true);
  if (!condicion) {
    throw new AssertionError({ message: descripcion });
  }
}
