import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compararCasos, conIdsEstables } from '../ui/servidor/cambios';
import { csvDeResultados } from '../ui/servidor/exportar';
import { novedad } from '../ui/web/avisos.js';

const caso = (id: string, nombre: string, pasos = `pasos de ${nombre}`) => ({ id, nombre, pasos, esperado: '' });

test('sin columna de ID, reordenar o renombrar no cambia el ID de cada caso', () => {
  const primero = conIdsEstables([caso('CP001', 'Entrar'), caso('CP002', 'Salir')], []);
  const segundo = conIdsEstables([caso('CP001', 'Buscar'), caso('CP002', 'Salir'), caso('CP003', 'Entrar al sitio', 'pasos de Entrar')], primero.registro);

  assert.deepEqual(segundo.casos.map((item) => [item.id, item.nombre]), [['CP003', 'Buscar'], ['CP002', 'Salir'], ['CP001', 'Entrar al sitio']]);

  const tercero = conIdsEstables([caso('CP001', 'Pagar')], segundo.registro);
  assert.equal(tercero.casos[0].id, 'CP004');
});

test('compara los casos de dos versiones del plan', () => {
  assert.deepEqual(compararCasos([caso('CP001', 'A'), caso('CP002', 'B')], [caso('CP002', 'B', 'otros'), caso('CP003', 'C')]), {
    nuevos: ['CP003'], modificados: ['CP002'], eliminados: ['CP001'],
  });
});

test('el CSV de resultados no deja fórmulas ejecutables', () => {
  const texto = csvDeResultados([{ ...caso('CP001', '=1+1', 'dijo "hola"; chao'), estado: 'falló', escenarios: [{ fecha: '2026-01-02T10:00:00.000Z', error: '@malo' }] }]);

  assert.ok(texto.startsWith('﻿"ID";"Nombre";"Estado"'));
  assert.ok(texto.includes('"\'=1+1";"Falló";"2026-01-02";"\'@malo";"dijo ""hola""; chao"'));
});

test('avisa cuando Claude pregunta, se pausa o termina', () => {
  const base = { requerimiento: 'R1', inicio: 'x', enCurso: true, casos: [{ id: 'CP001', estado: 'escribiendo' }] };

  assert.equal(novedad(null, base), null);
  assert.match(novedad(base, { ...base, casos: [{ id: 'CP001', estado: 'esperando', pregunta: { texto: '¿Qué usuario?' } }] })!.titulo, /pregunta/);
  assert.match(novedad(base, { ...base, pausa: 'CP001 falló' })!.titulo, /pausa/);
  assert.equal(novedad(base, { ...base, enCurso: false, casos: [{ id: 'CP001', estado: 'listo' }] })!.texto, '1 listo, 0 con falla');
  assert.equal(novedad(base, base), null);
});
