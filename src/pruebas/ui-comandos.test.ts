import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';

const cuerpo = (nombre: string): string => fs.readFileSync(path.join(__dirname, '..', '..', 'skills', nombre, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n').split('\n---\n').slice(1).join('\n---\n');

test('/runly hace lo mismo que /runly:iniciar', () => {
  assert.equal(cuerpo('runly'), cuerpo('iniciar'));
});
