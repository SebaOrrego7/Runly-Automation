import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, test } from 'node:test';

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'trabajo-'));
const inicial = process.cwd();
let trabajo: typeof import('../ui/servidor/trabajo');

const escribir = (ruta: string, texto: string): void => {
  fs.mkdirSync(path.dirname(path.join(raiz, ruta)), { recursive: true });
  fs.writeFileSync(path.join(raiz, ruta), texto);
};
const leer = (ruta: string): string => fs.readFileSync(path.join(raiz, ruta), 'utf8');
const existe = (ruta: string): boolean => fs.existsSync(path.join(raiz, ruta));

before(async () => {
  process.chdir(raiz);
  trabajo = require('../ui/servidor/trabajo');
});

after(() => {
  process.chdir(inicial);
  fs.rmSync(raiz, { recursive: true, force: true });
});

test('descartar borra lo nuevo, devuelve lo editado y respeta lo que cambió después', () => {
  escribir('src/steps/world.ts', 'antes\n');
  escribir('src/pages/Base.ts', 'base\n');
  trabajo.anotarAntes('plan', 'CP001', 'src/steps/world.ts', Buffer.from('antes\n'));
  trabajo.anotarAntes('plan', 'CP001', 'src/pages/Base.ts', Buffer.from('base\n'));
  trabajo.anotarAntes('plan', 'CP001', 'src/pages/reservas/Nueva.ts', null);
  trabajo.anotarAntes('plan', 'CP001', 'src/resources/config.local.properties', null);
  escribir('src/steps/world.ts', 'antes\nagregado\n');
  escribir('src/pages/Base.ts', 'base\nagregado\n');
  escribir('src/pages/reservas/Nueva.ts', 'nueva\n');
  escribir('src/resources/config.local.properties', 'qa.usuario=x\n');
  trabajo.anotarDespues('plan', 'CP001');
  escribir('src/pages/Base.ts', 'base\nagregado\ndel usuario\n');

  assert.deepEqual(trabajo.trabajoPendiente('plan', 'CP001').sort(), ['src/pages/Base.ts', 'src/pages/reservas/Nueva.ts', 'src/steps/world.ts']);
  const resultado = trabajo.descartarTrabajo('plan', 'CP001');

  assert.deepEqual(resultado, { borrados: ['src/pages/reservas/Nueva.ts'], restaurados: ['src/steps/world.ts'], conservados: ['src/pages/Base.ts'] });
  assert.equal(existe('src/pages/reservas'), false);
  assert.equal(leer('src/steps/world.ts'), 'antes\n');
  assert.equal(leer('src/pages/Base.ts'), 'base\nagregado\ndel usuario\n');
  assert.equal(existe('src/resources/config.local.properties'), true);
  const respaldos = fs.readdirSync(path.join(raiz, 'target/runly/descartados'));
  assert.equal(leer(`target/runly/descartados/${respaldos[0]}/src/pages/reservas/Nueva.ts`), 'nueva\n');
  assert.deepEqual(trabajo.trabajoPendiente('plan', 'CP001'), []);
});

test('solo se borran los sobrantes que creó el propio caso', () => {
  escribir('src/pages/Vieja.ts', 'v\n');
  trabajo.anotarAntes('plan', 'CP002', 'src/pages/Sobra.ts', null);
  trabajo.anotarAntes('plan', 'CP002', 'src/pages/Sirve.ts', null);
  escribir('src/pages/Sobra.ts', 's\n');
  escribir('src/pages/Sirve.ts', 's\n');
  const sobran = trabajo.sobrantesDelTexto('Listo.\nSOBRA: src/pages/Sobra.ts\nSOBRA: `src/pages/Vieja.ts`\n');

  assert.deepEqual(trabajo.descartarTrabajo('plan', 'CP002', sobran).borrados, ['src/pages/Sobra.ts']);
  assert.equal(existe('src/pages/Vieja.ts'), true);
  assert.deepEqual(trabajo.trabajoPendiente('plan', 'CP002'), ['src/pages/Sirve.ts']);
});

test('lo que comparte otro caso a medias no se borra', () => {
  trabajo.anotarAntes('otro', 'CP001', 'src/pages/Comun.ts', null);
  trabajo.anotarAntes('otro', 'CP002', 'src/pages/Comun.ts', null);
  escribir('src/pages/Comun.ts', 'c\n');

  assert.deepEqual(trabajo.trabajoPendiente('otro', 'CP001'), []);
});

test('no borra una página nueva que otro archivo sigue importando', () => {
  escribir('src/steps/mundo.ts', "import { SalaPage } from '../pages/salas/SalaPage';\n");
  trabajo.anotarAntes('roto', 'CP001', 'src/pages/salas/SalaPage.ts', null);
  trabajo.anotarAntes('roto', 'CP001', 'src/pages/salas/Ayuda.ts', null);
  trabajo.anotarAntes('roto', 'CP001', 'src/pages/salas/Suelta.ts', null);
  escribir('src/pages/salas/SalaPage.ts', "import { ayuda } from './Ayuda';\n");
  escribir('src/pages/salas/Ayuda.ts', 'export const ayuda = 1;\n');
  escribir('src/pages/salas/Suelta.ts', 'export const suelta = 1;\n');
  trabajo.anotarDespues('roto', 'CP001');

  const resultado = trabajo.descartarTrabajo('roto', 'CP001');

  assert.deepEqual(resultado.borrados, ['src/pages/salas/Suelta.ts']);
  assert.deepEqual(resultado.conservados.sort(), ['src/pages/salas/Ayuda.ts', 'src/pages/salas/SalaPage.ts']);
});

test('lista de una vez los casos del plan que tienen algo a medias', () => {
  trabajo.anotarAntes('varios', 'CP 001', 'src/pages/Medias.ts', null);
  escribir('src/pages/Medias.ts', 'm\n');

  assert.deepEqual(trabajo.trabajosPendientes('varios', ['CP 001', 'CP002']), { 'CP 001': ['src/pages/Medias.ts'] });
});

test('al descartar, el caso fallido vuelve a quedar sin prueba', () => {
  const { anotarResultado, estadosDeCasos } = require('../ui/servidor/existente') as typeof import('../ui/servidor/existente');
  trabajo.anotarAntes('estado', 'CP001', 'src/pages/Fallida.ts', null);
  escribir('src/pages/Fallida.ts', 'f\n');
  escribir('src/pages/Buena.ts', 'b\n');
  anotarResultado('estado', 'CP001', 'falló', ['src/pages/Fallida.ts']);
  anotarResultado('estado', 'CP002', 'pasó', ['src/pages/Buena.ts']);

  trabajo.descartarTrabajo('estado', 'CP001');

  assert.deepEqual(Object.keys(estadosDeCasos('estado')), ['CP002']);
});
