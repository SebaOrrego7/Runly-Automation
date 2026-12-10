import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import { elegirClaude } from '../ui/servidor/asistente';
import { configuracionMcp } from '../ui/servidor/mcp';

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'instalado-'));

after(() => fs.rmSync(temporal, { recursive: true, force: true }));

function crear(...partes: string[]): string {
  const ruta = path.join(temporal, ...partes);
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, '');
  return ruta;
}

test('Claude recibe el navegador de Playwright aunque el repositorio no tenga .mcp.json', () => {
  const { playwright } = JSON.parse(configuracionMcp()).mcpServers;
  assert.equal(playwright.command, process.execPath);
  assert.equal(fs.existsSync(playwright.args[0]), true);
  assert.deepEqual(playwright.args.slice(1), ['--output-dir', 'target/ui/mcp']);
});

test('la vista en vivo conecta el navegador de Claude con el de Runly', () => {
  const { playwright } = JSON.parse(configuracionMcp('http://127.0.0.1:9222')).mcpServers;
  assert.deepEqual(playwright.args.slice(3), ['--cdp-endpoint', 'http://127.0.0.1:9222']);
});

test('el lanzador del MCP entrega sus argumentos a npx', () => {
  const carpeta = path.join(temporal, 'falso');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'npx.cmd'), '@echo %*\r\n');
  fs.writeFileSync(path.join(carpeta, 'npx'), '#!/bin/sh\necho "$@"\n', { mode: 0o755 });
  const clave = Object.keys(process.env).find((nombre) => nombre.toUpperCase() === 'PATH') ?? 'PATH';
  const resultado = spawnSync(process.execPath, [path.resolve('scripts', 'playwright-mcp.cjs'), '--cdp-endpoint', 'http://127.0.0.1:9222'], {
    cwd: temporal,
    encoding: 'utf8',
    env: { ...process.env, [clave]: `${carpeta}${path.delimiter}${process.env[clave]}` },
  });
  assert.match(resultado.stdout, /@playwright\/mcp@\S+ "?--cdp-endpoint"? "?http:\/\/127\.0\.0\.1:9222/);
});

test('encuentra el Claude instalado con npm en Windows', () => {
  const guion = crear('npm', 'claude');
  const lote = crear('npm', 'claude.cmd');
  const programa = crear('npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
  assert.deepEqual(elegirClaude([guion, lote], 'win32'), [programa]);
});

test('encuentra el Claude de npm antiguo, que se ejecuta con node', () => {
  const lote = crear('antiguo', 'claude.cmd');
  const cli = crear('antiguo', 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
  assert.deepEqual(elegirClaude([lote], 'win32'), [process.execPath, cli]);
});

test('usa tal cual el ejecutable nativo de Claude', () => {
  assert.deepEqual(elegirClaude(['C:\\bin\\claude.exe'], 'win32'), ['C:\\bin\\claude.exe']);
  assert.deepEqual(elegirClaude(['/usr/local/bin/claude'], 'linux'), ['/usr/local/bin/claude']);
  assert.equal(elegirClaude([], 'win32'), null);
});
