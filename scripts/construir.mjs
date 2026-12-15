import { build } from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const salida = 'dist';
fs.rmSync(salida, { recursive: true, force: true });
if (fs.existsSync('package-lock.json')) fs.copyFileSync('package-lock.json', 'desarrollo-lock.json');

await build({
  entryPoints: ['src/ui/servidor/servidor.ts'],
  outfile: path.join(salida, 'runly.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['playwright'],
  supported: { 'dynamic-import': false },
  legalComments: 'eof',
  banner: { js: "process.env.NODE_PATH = require('node:path').join(process.cwd(), 'node_modules'); require('node:module')._initPaths();" },
});

fs.cpSync('src/ui/web', path.join(salida, 'web'), { recursive: true });
fs.cpSync('src/ui/formatos', path.join(salida, 'formatos'), { recursive: true });

const iconos = fs.readFileSync('src/ui/web/iconos.js', 'utf-8').match(/\[[\s\S]*?\];/)[0].match(/'([a-z0-9-]+)'/g).map((nombre) => nombre.slice(1, -1));
fs.mkdirSync(path.join(salida, 'web', 'iconos'), { recursive: true });
for (const nombre of iconos) fs.copyFileSync(path.join('node_modules', 'lucide-static', 'icons', `${nombre}.svg`), path.join(salida, 'web', 'iconos', `${nombre}.svg`));

const fuentes = [...fs.readFileSync('src/ui/web/estilos.css', 'utf-8').matchAll(/url\('\/fuentes\/([^']+)'\)/g)].map((coincidencia) => coincidencia[1]);
const paquetes = { geist: '@fontsource/geist', 'geist-mono': '@fontsource/geist-mono', 'funnel-display': '@fontsource/funnel-display', 'bricolage-grotesque': '@fontsource/bricolage-grotesque' };
for (const fuente of fuentes) {
  const [familia, archivo] = fuente.split('/');
  const destino = path.join(salida, 'web', 'fuentes', familia);
  fs.mkdirSync(destino, { recursive: true });
  fs.copyFileSync(path.join('node_modules', paquetes[familia], 'files', archivo), path.join(destino, archivo));
}

fs.cpSync('plantilla', path.join(salida, 'plantilla'), { recursive: true });
console.log(`Construido en ${salida}: ${iconos.length} iconos, ${fuentes.length} fuentes.`);
