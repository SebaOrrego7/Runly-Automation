import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { canalElegido, navegadorInstalado } from '../../plantilla/src/utilidades/navegador';
import { elegirNavegador } from '../ui/servidor/navegadorElegido';
import { loQueFalta } from '../ui/servidor/requisitos';

const windows = { ProgramFiles: 'C:/Programas', 'ProgramFiles(x86)': 'C:/Programas86' };
const soloEdge = (ruta: string): boolean => ruta.endsWith('msedge.exe');

test('usa Edge si lo eligen o si no hay Chrome', () => {
  assert.equal(navegadorInstalado('msedge', 'win32', windows, soloEdge), true);
  assert.equal(navegadorInstalado('chrome', 'win32', windows, soloEdge), false);
  assert.equal(canalElegido('chrome', (canal) => canal === 'msedge'), 'msedge');
  assert.equal(canalElegido('chrome', () => true), 'chrome');
  assert.equal(canalElegido('msedge', () => true), 'msedge');
  assert.equal(canalElegido('chromium', () => false), 'chromium');
});

test('con solo Edge no falta nada para empezar', () => {
  assert.equal(loQueFalta({ plataforma: 'win32', node: '24.1.0', entorno: windows, existe: soloEdge, hayNpm: () => true }), null);
});

test('guarda el navegador elegido sin tocar lo demás de la configuración local', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'navegador-'));
  const local = path.join(raiz, 'src', 'resources', 'config.local.properties');
  fs.mkdirSync(path.dirname(local), { recursive: true });
  fs.writeFileSync(local, 'qa.usuario=ana\nnavegador.canal=chrome\n');

  elegirNavegador(raiz, 'msedge');

  assert.equal(fs.readFileSync(local, 'utf-8'), 'qa.usuario=ana\nnavegador.canal=msedge\n');
  assert.throws(() => elegirNavegador(raiz, 'firefox'), /Chrome o Edge/);
  fs.rmSync(raiz, { recursive: true, force: true });
});
