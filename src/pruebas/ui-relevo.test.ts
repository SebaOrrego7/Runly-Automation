import assert from 'node:assert/strict';
import { type ChildProcess, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'relevo-'));
const registro = path.join(carpeta, 'target', 'ui', 'servidor.json');
const procesos: ChildProcess[] = [];

after(async () => {
  for (const proceso of procesos) proceso.kill();
  await new Promise((resolver) => setTimeout(resolver, 500));
  fs.rmSync(carpeta, { recursive: true, force: true });
});

function abrir(): ChildProcess {
  const proceso = spawn(process.execPath, [path.resolve('node_modules', 'tsx', 'dist', 'cli.mjs'), path.resolve('src', 'ui', 'servidor', 'servidor.ts'), '--oculto', '--sin-abrir', '--puerto', '4871'], { cwd: carpeta, stdio: 'ignore' });
  procesos.push(proceso);
  return proceso;
}

async function esperar(condicion: () => boolean): Promise<void> {
  for (let intento = 0; intento < 150 && !condicion(); intento++) await new Promise((resolver) => setTimeout(resolver, 100));
  assert.equal(condicion(), true);
}

const leer = (): { puerto: number; pid: number } | null => {
  try {
    return JSON.parse(fs.readFileSync(registro, 'utf8'));
  } catch {
    return null;
  }
};

test('al abrir Runly otra vez, el nuevo reemplaza al anterior en el mismo puerto', async () => {
  abrir();
  await esperar(() => Boolean(leer()));
  const primero = leer()!;
  abrir();
  await esperar(() => Boolean(leer()) && leer()!.pid !== primero.pid);
  assert.equal(leer()!.puerto, primero.puerto);
  assert.throws(() => process.kill(primero.pid, 0));
});
