import * as fs from 'node:fs';
import * as path from 'node:path';

const LANZADOR = [path.join(__dirname, '..', 'scripts'), path.join(__dirname, '..', '..', '..', 'scripts')]
  .map((carpeta) => path.join(carpeta, 'playwright-mcp.cjs'))
  .find((ruta) => fs.existsSync(ruta)) as string;

export function configuracionMcp(endpoint?: string): string {
  const args = [LANZADOR, '--output-dir', 'target/ui/mcp', ...(endpoint ? ['--cdp-endpoint', endpoint] : [])];
  return JSON.stringify({ mcpServers: { playwright: { command: process.execPath, args } } });
}
