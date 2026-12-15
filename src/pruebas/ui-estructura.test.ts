import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { estructuraDelProyecto, nuevoEscenario } from '../ui/servidor/estructura';

function proyecto(carpetas: string[]): string {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'estructura-'));
  for (const carpeta of carpetas) fs.mkdirSync(path.join(raiz, carpeta), { recursive: true });
  return raiz;
}

test('un proyecto nuevo ordena por módulo y uno con carpeta por plan conserva ese orden', () => {
  assert.equal(estructuraDelProyecto(proyecto([])), 'modulos');
  assert.equal(estructuraDelProyecto(proyecto(['planillas/R1', 'src/features/login/CP001'])), 'modulos');
  assert.equal(estructuraDelProyecto(proyecto(['planillas/R1', 'src/features/R1/login'])), 'planes');
});

test('el caso de otro plan con el mismo ID no se pisa', () => {
  const raiz = proyecto(['planillas/R1', 'planillas/R2', 'src/features/login/CP001']);
  const caso = { id: 'CP001', nombre: 'Entrar', pasos: '1. Entrar', esperado: '' };
  const ruta = 'src/features/login/CP001/CP001.feature';
  fs.writeFileSync(path.join(raiz, ruta), '@Login @CP001 @R1\nFeature: CP001 - Entrar\n');
  assert.equal(nuevoEscenario(caso, 'R1', 'login', raiz).ruta, ruta);
  assert.equal(nuevoEscenario(caso, 'R2', 'login', raiz).ruta, 'src/features/login/R2-CP001/R2-CP001.feature');
});
