import * as path from 'node:path';
import { comandoClaude } from './asistente';
import { llamarAClaude } from './claude';
import { RAIZ } from './archivos';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

export interface PreguntaDeAprendizaje {
  pregunta?: string;
  concepto?: string;
  ruta?: string;
}

const LIMITE_MS = 120_000;
const PROFESOR = 'Eres un profesor paciente. Quien pregunta está aprendiendo automatización de pruebas y puede no saber programar. Responde en español, simple y breve (máximo 8 líneas), con un ejemplo corto si ayuda. Sin tecnicismos sin explicar.';

function instruccion({ pregunta, concepto, ruta }: PreguntaDeAprendizaje): string {
  return [
    'La base usa Playwright, playwright-bdd (Gherkin en español), TypeScript y capas features → steps → pages.',
    concepto ? `Está mirando el concepto: ${concepto}.` : '',
    ruta ? `Está mirando el archivo ${path.resolve(RAIZ, ruta)}; puedes leerlo si lo necesitas.` : '',
    `Pregunta: ${pregunta}`,
  ].filter(Boolean).join('\n');
}

export async function preguntarAClaude(datos: PreguntaDeAprendizaje, comando: string[] | null = comandoClaude()): Promise<string> {
  if (!datos.pregunta?.trim()) throw new ErrorDeUsuario('Escribe tu pregunta.');
  if (!comando) throw new ErrorDeUsuario('Claude no está instalado en este equipo.');
  const { codigo, salida, errores } = await llamarAClaude(comando, { modelo: 'haiku', sistema: PROFESOR, herramientas: datos.ruta ? 'Read' : '', entrada: instruccion(datos), cwd: RAIZ, limite: LIMITE_MS });
  if (codigo === 0 && salida.trim()) return salida.trim();
  throw new ErrorDeUsuario(`Claude no pudo responder${errores ? `: ${errores.slice(0, 300)}` : ''}.`);
}

export function registrarAprender(enrutador: Enrutador): void {
  enrutador.ruta('POST', '/api/aprender', async ({ req }, res) => {
    const datos = await leerJson<PreguntaDeAprendizaje>(req);
    responderJson(res, 200, { respuesta: await preguntarAClaude(datos) });
  });
}
