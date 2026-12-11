import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cifraDeTokens, gastoDeLaCorrida } from '../ui/web/consumo.js';

const cuenta = (usado: number) => ({ five_hour: { usado, reinicia: 4_000_000_000 }, seven_day: { usado, reinicia: 4_000_000_000 } });

test('muestra grande el porcentaje de la sesión que gastó la automatización y chico los tokens', () => {
  assert.deepEqual(gastoDeLaCorrida({ costo: 0.04, tokens: 123_000, parte: { five_hour: 3.4, seven_day: 0.5 } }), { grande: '≈ 3 %', de: 'de tu sesión', ancho: 3.4, tokens: '123 mil tokens', detalle: '< 1 % de tu semana · ≈ US$0,04' });
});

test('usar Claude en otros proyectos no cambia lo gastado en la corrida', () => {
  const parte = { five_hour: 3 };

  assert.deepEqual(gastoDeLaCorrida({ tokens: 10, parte, cuota: cuenta(0.9) }), gastoDeLaCorrida({ tokens: 10, parte, cuota: cuenta(0.1) }));
});

test('con plan, mientras corre se ve la barra aunque todavía no esté medido', () => {
  assert.deepEqual(gastoDeLaCorrida({ enCurso: true, cuota: cuenta(0.2) }), { grande: '0 %', de: 'de tu sesión', ancho: 0, tokens: '0 tokens', detalle: '' });
  assert.deepEqual(gastoDeLaCorrida({ enCurso: true, tokens: 5000, cuota: cuenta(0.2) }), { grande: '… %', de: 'midiendo tu sesión', ancho: 0, tokens: '5 mil tokens', detalle: '' });
});

test('sin plan que medir muestra lo que gastó', () => {
  assert.deepEqual(gastoDeLaCorrida({ costo: 0.04, tokens: 123_000 }), { grande: '≈ US$0,04', de: '', ancho: null, tokens: '123 mil tokens', detalle: '' });
  assert.deepEqual(gastoDeLaCorrida({}), { grande: '0 tokens', de: '', ancho: null, tokens: '', detalle: '' });
  assert.equal(cifraDeTokens(2_400_000), '2.4 M');
  assert.equal(gastoDeLaCorrida({ costo: 0.0035 }).grande, '< US$0,01');
});
