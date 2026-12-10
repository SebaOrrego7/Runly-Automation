import * as fs from 'node:fs';
import * as path from 'node:path';

const LANZADOR = [path.join(__dirname, '..', 'scripts'), path.join(__dirname, '..', '..', '..', 'scripts')]
  .map((carpeta) => path.join(carpeta, 'playwright-mcp.cjs'))
  .find((ruta) => fs.existsSync(ruta)) as string;

export function configuracionMcp(endpoint?: string, secretos?: string): string {
  const args = [LANZADOR, '--output-dir', 'target/ui/mcp', ...(endpoint ? ['--cdp-endpoint', endpoint] : []), ...(secretos ? ['--secrets', secretos] : [])];
  return JSON.stringify({ mcpServers: { playwright: { command: process.execPath, args } } });
}

export function entornoEnVivo(): Record<string, string> {
  const gancho = path.join(path.dirname(LANZADOR), 'ver-en-vivo.cjs').replace(/\\/g, '/');
  return { RUNLY_VIVO: path.resolve('target', 'ui', 'vivo.jpg'), NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --require "${gancho}"`.trim() };
}
