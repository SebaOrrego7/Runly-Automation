import assert from 'node:assert/strict';
import * as os from 'node:os';
import { test } from 'node:test';
import { llamarAClaude } from '../ui/servidor/claude';

const eco = [process.execPath, '-e', "let t='';process.stdin.on('data',(d)=>t+=d).on('end',()=>console.log(JSON.stringify({args:process.argv.slice(1),entrada:t})))", '--'];

test('una consulta corta va sin tu configuración ni herramientas y con un prompt propio', async () => {
  const { codigo, salida } = await llamarAClaude(eco, { modelo: 'haiku', sistema: 'Responde breve.', entrada: 'hola', cwd: os.tmpdir() });
  const { args, entrada } = JSON.parse(salida);

  assert.equal(codigo, 0);
  assert.equal(entrada, 'hola');
  assert.deepEqual(args, ['-p', '--model', 'haiku', '--setting-sources', 'project', '--disable-slash-commands', '--strict-mcp-config', '--tools', '', '--system-prompt', 'Responde breve.']);
});

test('con herramientas y escritura se pueden pedir permisos sin prompt propio', async () => {
  const { salida } = await llamarAClaude(eco, { modelo: 'sonnet', herramientas: 'Read,Write', escribe: true, entrada: '', cwd: os.tmpdir() });

  assert.deepEqual(JSON.parse(salida).args, ['-p', '--model', 'sonnet', '--setting-sources', 'project', '--disable-slash-commands', '--strict-mcp-config', '--tools', 'Read,Write', '--disallowedTools', 'Read(**/*.local.properties),Read(**/.env),Read(**/.env.*)', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Write']);
});

test('si el programa no existe lo dice', async () => {
  await assert.rejects(llamarAClaude(['no-existe-este-programa'], { modelo: 'haiku', entrada: '', cwd: os.tmpdir() }), /No pude abrir Claude/);
});
