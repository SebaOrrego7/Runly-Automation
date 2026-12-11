import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import { test } from 'node:test';

test('el plugin no trae candado de npm, así Claude Code no instala nada junto a él', () => {
  assert.equal(execFileSync('git', ['ls-files', 'package-lock.json', 'npm-shrinkwrap.json'], { encoding: 'utf-8' }), '');
});

test('el paquete busca Playwright en el proyecto, sin depender de node_modules propios', () => {
  assert.doesNotMatch(fs.readFileSync('dist/runly.cjs', 'utf-8'), /import\(["']playwright["']\)/);
});
