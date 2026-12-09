const comando = ['npx', '-y', '@playwright/mcp@0.0.86', ...process.argv.slice(2).map((argumento) => `"${argumento}"`)].join(' ');
require('node:child_process').spawn(comando, { stdio: 'inherit', shell: true }).on('exit', (codigo) => process.exit(codigo ?? 0));
