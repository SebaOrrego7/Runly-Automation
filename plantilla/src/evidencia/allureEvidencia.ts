import { AssertionError } from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as allure from 'allure-js-commons';
import { DIR_RESULTADOS_ALLURE } from '../config/config';

export type EstadoPrueba = 'PASSED' | 'FAILED' | 'ERROR';

// Registra una acción como paso de Allure, con su captura. Un paso FAILED se marca como
// fallido y uno ERROR como roto (Allure decide por el tipo de error: AssertionError = fallido).
export async function registrarPaso(paso: string, descripcion: string, detalleTecnico: string | null,
                                    estado: EstadoPrueba, captura: Buffer | null): Promise<void> {
  let error: Error | null = null;
  try {
    await allure.step(paso, async (contexto) => {
      await contexto.parameter('Detalle', descripcion);
      if (captura && captura.length > 0) {
        await allure.attachment(paso, captura, { contentType: 'image/jpeg', fileExtension: 'jpg' });
      }
      if (estado !== 'PASSED') {
        error = estado === 'ERROR' ? new Error(descripcion) : new AssertionError({ message: descripcion });
        if (detalleTecnico) error.stack = detalleTecnico;
        throw error;
      }
    });
  } catch (e) {
    if (e !== error) {
      console.warn(`No se pudo registrar el paso en Allure: ${e instanceof Error ? e.message : e}`);
    }
  }
}

export function registrarAmbiente(datos: Record<string, string>): void {
  const lineas = Object.entries(datos)
    .filter(([, valor]) => valor.trim() !== '')
    .map(([clave, valor]) => `${clave.replace(/ /g, '\\ ')}=${valor}`);
  try {
    const directorio = path.resolve(DIR_RESULTADOS_ALLURE);
    fs.mkdirSync(directorio, { recursive: true });
    fs.writeFileSync(path.join(directorio, 'environment.properties'), lineas.join('\n'), 'utf-8');
  } catch (e) {
    console.warn(`No se pudo escribir el ambiente de Allure: ${e instanceof Error ? e.message : e}`);
  }
}
