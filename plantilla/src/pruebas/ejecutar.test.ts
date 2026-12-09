import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as path from 'node:path';
import { comandoDe, traducirArgumentos } from '../scripts/ejecutar';

test('--headless se traduce a variable de entorno y no llega a Playwright', () => {
  const traducido = traducirArgumentos(['--headless']);
  assert.equal(traducido.env.HEADLESS, 'true');
  assert.deepEqual(traducido.playwright, []);
});

test('--sin-pdf y --sin-allure desactivan la evidencia', () => {
  const traducido = traducirArgumentos(['--sin-pdf', '--sin-allure']);
  assert.equal(traducido.env.PDF, 'false');
  assert.equal(traducido.env.ALLURE, 'false');
  assert.deepEqual(traducido.playwright, []);
});

test('--tags va a bddgen y no a Playwright', () => {
  const traducido = traducirArgumentos(['--tags', '@R100 and @CP001']);
  assert.deepEqual(traducido.bddgen, ['--tags', '@R100 and @CP001']);
  assert.deepEqual(traducido.playwright, []);
});

test('--tags=expresion también se reconoce', () => {
  assert.deepEqual(traducirArgumentos(['--tags=@Login']).bddgen, ['--tags', '@Login']);
});

test('--dry-run lista los escenarios sin generar evidencia', () => {
  const traducido = traducirArgumentos(['--dry-run']);
  assert.deepEqual(traducido.playwright, ['--list']);
  assert.equal(traducido.env.PDF, 'false');
  assert.equal(traducido.env.ALLURE, 'false');
});

test('la ruta de un feature se usa como filtro de Playwright', () => {
  assert.deepEqual(traducirArgumentos(['src/features/login/login.feature']).playwright, ['login/login.feature']);
  assert.deepEqual(traducirArgumentos(['src\\features\\login\\login.feature']).playwright, ['login/login.feature']);
});

test('las demás opciones pasan tal cual a Playwright', () => {
  assert.deepEqual(traducirArgumentos(['--workers', '2', '--retries=1']).playwright, ['--workers', '2', '--retries=1']);
});

test('--dry-run exige que todos los pasos estén definidos; una ejecución normal no', () => {
  assert.equal(traducirArgumentos(['--dry-run']).env.PASOS_FALTANTES, 'fail-on-gen');
  assert.equal(traducirArgumentos(['--tags', '@Login']).env.PASOS_FALTANTES, undefined);
});

test('bddgen y playwright se ejecutan con node, sin pasar por la consola de Windows', () => {
  const [programa, cli] = comandoDe('bddgen');
  assert.equal(programa, process.execPath);
  assert.equal(cli, path.resolve('node_modules', 'playwright-bdd', 'dist', 'cli', 'index.js'));
  assert.equal(comandoDe('playwright')[1], path.resolve('node_modules', '@playwright', 'test', 'cli.js'));
});
