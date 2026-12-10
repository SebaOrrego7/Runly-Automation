import { spawn } from 'node:child_process';
import { ErrorDeUsuario } from './rutas';

export interface Consulta {
  modelo: string;
  entrada: string;
  cwd: string;
  sistema?: string;
  herramientas?: string;
  escribe?: boolean;
  json?: boolean;
  limite?: number;
}

export const SECRETOS = ['Read(**/*.local.properties)', 'Read(**/.env)', 'Read(**/.env.*)'];
export const SIN_AJUSTES_PROPIOS = ['--setting-sources', 'project', '--disable-slash-commands', '--strict-mcp-config'];

export function llamarAClaude(comando: string[], consulta: Consulta): Promise<{ codigo: number | null; salida: string; errores: string }> {
  const [programa, ...base] = comando;
  const herramientas = consulta.herramientas ?? '';
  const argumentos = ['-p', '--model', consulta.modelo, ...(consulta.json ? ['--output-format', 'json'] : []), ...SIN_AJUSTES_PROPIOS, '--tools', herramientas,
    ...(herramientas ? ['--disallowedTools', SECRETOS.join(',')] : []),
    ...(consulta.escribe ? ['--permission-mode', 'acceptEdits', '--allowedTools', herramientas] : []),
    ...(consulta.sistema ? ['--system-prompt', consulta.sistema] : [])];
  return new Promise((resolver, rechazar) => {
    const proceso = spawn(programa, [...base, ...argumentos], { cwd: consulta.cwd, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0' } });
    let salida = '';
    let errores = '';
    const reloj = setTimeout(() => proceso.kill(), consulta.limite ?? 180_000);
    proceso.stdout.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.stderr.on('data', (parte: Buffer) => { errores = (errores + parte.toString()).slice(-1500); });
    proceso.stdin.on('error', () => undefined);
    proceso.on('error', (error) => {
      clearTimeout(reloj);
      rechazar(new ErrorDeUsuario(`No pude abrir Claude: ${error.message}`, 502));
    });
    proceso.on('close', (codigo) => {
      clearTimeout(reloj);
      resolver({ codigo, salida, errores: errores.trim() });
    });
    proceso.stdin.end(consulta.entrada);
  });
}
