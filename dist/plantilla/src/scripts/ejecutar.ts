import { spawnSync } from 'node:child_process';
import * as path from 'node:path';

export interface ArgumentosTraducidos {
  bddgen: string[];
  playwright: string[];
  env: Record<string, string>;
}

const RUTA_FEATURES = /^src[\\/]features[\\/]/;

export function traducirArgumentos(argumentos: string[]): ArgumentosTraducidos {
  const traducido: ArgumentosTraducidos = { bddgen: [], playwright: [], env: {} };
  for (let indice = 0; indice < argumentos.length; indice++) {
    const argumento = argumentos[indice];
    if (argumento === '--headless') traducido.env.HEADLESS = 'true';
    else if (argumento === '--sin-pdf') traducido.env.PDF = 'false';
    else if (argumento === '--sin-allure') traducido.env.ALLURE = 'false';
    else if (argumento === '--tags') traducido.bddgen.push('--tags', argumentos[++indice] ?? '');
    else if (argumento.startsWith('--tags=')) traducido.bddgen.push('--tags', argumento.slice('--tags='.length));
    else if (argumento === '--dry-run') {
      traducido.playwright.push('--list');
      traducido.env.PDF = 'false';
      traducido.env.ALLURE = 'false';
      traducido.env.PASOS_FALTANTES = 'fail-on-gen';
    } else if (RUTA_FEATURES.test(argumento)) {
      traducido.playwright.push(argumento.replace(RUTA_FEATURES, '').split('\\').join('/'));
    } else traducido.playwright.push(argumento);
  }
  return traducido;
}

const CLI = {
  bddgen: path.join('playwright-bdd', 'dist', 'cli', 'index.js'),
  playwright: path.join('@playwright', 'test', 'cli.js'),
};

export function comandoDe(nombre: keyof typeof CLI): [programa: string, cli: string] {
  return [process.execPath, path.resolve('node_modules', CLI[nombre])];
}

function ejecutarComando(nombre: keyof typeof CLI, argumentos: string[], env: NodeJS.ProcessEnv): number {
  const [programa, cli] = comandoDe(nombre);
  return spawnSync(programa, [cli, ...argumentos], { stdio: 'inherit', env }).status ?? 1;
}

if (require.main === module) {
  const { bddgen, playwright, env } = traducirArgumentos(process.argv.slice(2));
  const entorno = { ...process.env, ...env };
  const codigoBddgen = ejecutarComando('bddgen', ['test', ...bddgen], entorno);
  process.exit(codigoBddgen !== 0 ? codigoBddgen : ejecutarComando('playwright', ['test', ...playwright], entorno));
}
