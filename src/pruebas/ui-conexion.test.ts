import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estadoDeConexion } from '../ui/web/conexion.js';

const AHORA = Date.parse('2026-01-01T12:00:00Z');
const hace = (minutos: number): string => new Date(AHORA - minutos * 60_000).toISOString();

test('dice qué dirección se probó y si abrió', () => {
  assert.deepEqual(estadoDeConexion({ ok: true, mensaje: 'CONEXIÓN OK: https://portal.ejemplo/app', fecha: hace(1) }, AHORA), { clase: 'conexion-ok', titulo: 'Abre portal.ejemplo' });
  assert.deepEqual(estadoDeConexion({ ok: false, mensaje: 'SIN CONEXIÓN: no responde\nURL: http://10.0.0.1:8080/x', fecha: hace(1) }, AHORA), { clase: 'conexion-falla', titulo: 'No abre 10.0.0.1:8080' });
});

test('sin URL configurada no dice que está conectado', () => {
  assert.deepEqual(estadoDeConexion({ ok: true, sinUrl: true, mensaje: 'Sin URL configurada.', fecha: hace(1) }, AHORA), { clase: '', titulo: 'Falta la URL' });
});

test('un resultado antiguo se olvida, porque la VPN pudo cortarse', () => {
  assert.deepEqual(estadoDeConexion({ ok: true, mensaje: 'CONEXIÓN OK: https://portal.ejemplo', fecha: hace(6) }, AHORA), { clase: '', titulo: 'Probar sistema' });
  assert.deepEqual(estadoDeConexion(null, AHORA), { clase: '', titulo: 'Probar sistema' });
});
