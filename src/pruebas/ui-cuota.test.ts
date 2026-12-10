import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cuotaDelTexto } from '../ui/servidor/cuota';

const hoy = new Date(2026, 11, 9, 23, 0);
const segundos = (...partes: [number, number, number, number, number]) => new Date(...partes).getTime() / 1000;

test('lee la sesión y la semana que muestra /usage', () => {
  const texto = 'Current session: 95% used · resets Dec 10, 12:20am (America/Santiago)\nCurrent week (all models): 43% used · resets Dec 11, 1am (America/Santiago)\n';

  assert.deepEqual(cuotaDelTexto(texto, hoy), {
    five_hour: { usado: 0.95, reinicia: segundos(2026, 11, 10, 0, 20) },
    seven_day: { usado: 0.43, reinicia: segundos(2026, 11, 11, 1, 0) },
  });
});

test('un reinicio de enero visto en diciembre es del año siguiente, y sin fecha es hoy o mañana', () => {
  assert.equal(cuotaDelTexto('Current session: 1% used · resets Jan 2, 3pm', hoy)?.five_hour.reinicia, segundos(2027, 0, 2, 15, 0));
  assert.equal(cuotaDelTexto('Current session: 1% used · resets 12:20am', hoy)?.five_hour.reinicia, segundos(2026, 11, 10, 0, 20));
});

test('sin datos de plan no inventa nada', () => {
  assert.equal(cuotaDelTexto('You are using an API key', hoy), null);
});
