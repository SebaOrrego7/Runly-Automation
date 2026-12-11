import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loQueFalta } from '../ui/servidor/requisitos';

const equipo = { plataforma: 'win32' as const, node: '24.1.0', entorno: { ProgramFiles: 'C:/Programas' }, existe: () => true, hayNpm: () => true };

test('un equipo completo no tiene nada pendiente', () => {
  assert.equal(loQueFalta(equipo), null);
});

test('dice qué instalar y de dónde cuando falta algo', () => {
  assert.match(loQueFalta({ ...equipo, existe: () => false })!, /Google Chrome o Microsoft Edge.*google\.com\/chrome/);
  assert.match(loQueFalta({ ...equipo, node: '18.2.0' })!, /Node\.js 22.*18\.2\.0.*nodejs\.org/);
  assert.match(loQueFalta({ ...equipo, hayNpm: () => false })!, /npm/);
});
