import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { parteDeLaCuenta, partePropia } from '../ui/servidor/reparto';

const DESDE = Date.parse('2026-01-01T12:00:00Z');
const linea = (id: string, sesion: string, minuto: number, salida: number, modelo = 'claude-haiku') => JSON.stringify({ type: 'assistant', sessionId: sesion, timestamp: new Date(DESDE + minuto * 60_000).toISOString(), message: { id, model: modelo, usage: { output_tokens: salida } } });

function proyectos(archivos: Record<string, string[]>): string {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'reparto-'));
  for (const [ruta, lineas] of Object.entries(archivos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
    fs.writeFileSync(path.join(raiz, ruta), lineas.join('\n'));
  }
  return raiz;
}

test('reparte el consumo entre la automatización y los otros proyectos, sin contar dos veces ni lo anterior', () => {
  const carpeta = proyectos({
    'uno/runly.jsonl': [linea('a', 'runly', 1, 100), linea('a', 'runly', 1, 100), '{roto', linea('viejo', 'runly', -5, 999)],
    'dos/otra.jsonl': [linea('b', 'otra', 2, 100)],
    'dos/otra/subagents/x.jsonl': [linea('c', 'otra', 3, 100, 'claude-sonnet')],
  });

  assert.equal(partePropia(DESDE, new Set(['runly']), carpeta), 0.2);
});

test('si no encuentra lo gastado por la automatización no inventa un porcentaje', () => {
  assert.equal(partePropia(DESDE, new Set(['runly']), proyectos({ 'dos/otra.jsonl': [linea('b', 'otra', 2, 100)] })), null);
});

test('la parte de la corrida es lo que subió la cuenta por la fracción propia', () => {
  const inicial = { five_hour: { usado: 0.1, reinicia: 1000 }, seven_day: { usado: 0.4, reinicia: 9000 } };
  const ahora = { five_hour: { usado: 0.3, reinicia: 1000 }, seven_day: { usado: 0.02, reinicia: 999_000 } };

  assert.deepEqual(parteDeLaCuenta(inicial, ahora, 0.25), { five_hour: 5 });
});
