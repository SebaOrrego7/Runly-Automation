require('node:child_process').spawn('npx', ['-y', '@playwright/mcp@0.0.86'], { stdio: 'inherit', shell: true }).on('exit', (codigo) => process.exit(codigo ?? 0));
