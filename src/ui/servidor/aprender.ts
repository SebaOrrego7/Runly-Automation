import { spawn } from 'node:child_process';
import { comandoClaude } from './asistente';
import { RAIZ } from './archivos';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

export interface PreguntaDeAprendizaje {
  pregunta?: string;
  concepto?: string;
  ruta?: string;
}

const LIMITE_MS = 120_000;

function instruccion({ pregunta, concepto, ruta }: PreguntaDeAprendizaje): string {
  return [
    'Eres un profesor paciente. Quien pregunta está aprendiendo automatización de pruebas y puede no saber programar.',
    'Responde en español, simple y breve (máximo 8 líneas), con un ejemplo corto si ayuda. Sin tecnicismos sin explicar.',
    'La base usa Playwright, playwright-bdd (Gherkin en español), TypeScript y capas features → steps → pages.',
    concepto ? `Está mirando el concepto: ${concepto}.` : '',
    ruta ? `Está mirando el archivo ${ruta}; puedes leerlo si lo necesitas.` : '',
    `Pregunta: ${pregunta}`,
  ].filter(Boolean).join('\n');
}

export function preguntarAClaude(datos: PreguntaDeAprendizaje, comando: string[] | null = comandoClaude()): Promise<string> {
  if (!datos.pregunta?.trim()) return Promise.reject(new ErrorDeUsuario('Escribe tu pregunta.'));
  if (!comando) return Promise.reject(new ErrorDeUsuario('Claude no está instalado en este equipo.'));
  const [programa, ...base] = comando;
  return new Promise((resolver, rechazar) => {
    const proceso = spawn(programa, [...base, '-p', '--model', 'haiku'], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0' } });
    let salida = '';
    let errores = '';
    const reloj = setTimeout(() => proceso.kill(), LIMITE_MS);
    proceso.stdout.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.stderr.on('data', (parte: Buffer) => { errores += parte.toString(); });
    proceso.on('error', (error) => { clearTimeout(reloj); rechazar(new ErrorDeUsuario(`No pude abrir Claude: ${error.message}`)); });
    proceso.on('close', (codigo) => {
      clearTimeout(reloj);
      if (codigo === 0 && salida.trim()) resolver(salida.trim());
      else rechazar(new ErrorDeUsuario(`Claude no pudo responder${errores.trim() ? `: ${errores.trim().slice(0, 300)}` : ''}.`));
    });
    proceso.stdin.end(instruccion(datos));
  });
}

export function registrarAprender(enrutador: Enrutador): void {
  enrutador.ruta('POST', '/api/aprender', async ({ req }, res) => {
    const datos = await leerJson<PreguntaDeAprendizaje>(req);
    responderJson(res, 200, { respuesta: await preguntarAClaude(datos) });
  });
}
