const fs = require('node:fs');

const eligioEdge = ['config.local.properties', 'config.properties'].map((archivo) => {
  try {
    return /^[ \t]*navegador\.canal[ \t]*=[ \t]*(\S+)/m.exec(fs.readFileSync(`src/resources/${archivo}`, 'utf-8'))?.[1];
  } catch {
    return undefined;
  }
}).find(Boolean) === 'msedge';
const argumentos = [...(eligioEdge ? ['--browser', 'msedge'] : []), ...process.argv.slice(2)];
const comando = ['npx', '-y', '@playwright/mcp@0.0.86', ...argumentos.map((argumento) => `"${argumento}"`)].join(' ');
require('node:child_process').spawn(comando, { stdio: 'inherit', shell: true }).on('exit', (codigo) => process.exit(codigo ?? 0));
