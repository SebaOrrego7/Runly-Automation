import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { excelDePrueba } from './excelDePrueba';

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'pista-'));

after(() => fs.rmSync(temporal, { recursive: true, force: true }));

test('en un proyecto de plantilla la pista guardada vuelve al leer los casos', () => {
  fs.mkdirSync(path.join(temporal, 'planillas', 'R100'), { recursive: true });
  fs.writeFileSync(path.join(temporal, 'planillas', 'R100', 'casos.xlsx'), excelDePrueba([['ID', 'Nombre', 'Pasos', 'Resultado esperado'], ['CP001', 'Entrar', '1. Entrar', 'Ve el inicio']]));
  const guion = path.join(temporal, 'leer.ts');
  const servidor = path.resolve('src', 'ui', 'servidor').replaceAll('\\', '/');
  fs.writeFileSync(guion, `
import { guardarPista } from '${servidor}/planilla';
import { casosConEstado } from '${servidor}/requerimientos';
guardarPista('R100', 'CP001', 'Usa la sala A');
console.log(JSON.stringify(casosConEstado('R100').casos.map((caso) => caso.pista)));
`);
  const resultado = spawnSync(process.execPath, [path.resolve('node_modules', 'tsx', 'dist', 'cli.mjs'), guion], { cwd: temporal, encoding: 'utf8', timeout: 60_000 });
  assert.equal(resultado.status, 0, resultado.stderr);
  assert.deepEqual(JSON.parse(resultado.stdout.trim().split('\n').at(-1)!), ['Usa la sala A']);
});
