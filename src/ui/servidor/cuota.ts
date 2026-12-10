import { execFile } from 'node:child_process';
import * as os from 'node:os';
import { comandoClaude } from './asistente';
import type { Cuota } from './automatizacion';

const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const VIGENCIA = 45_000;

function momento(texto: string, ahora: Date): number {
  const partes = /(?:([A-Za-z]{3})[a-z]* (\d{1,2}),? (?:at )?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(texto);
  if (!partes) return 0;
  const [, mes, dia, hora, minutos = '0', tarde] = partes;
  const fecha = new Date(ahora);
  if (mes) fecha.setMonth(MESES.indexOf(mes.toLowerCase()), Number(dia));
  fecha.setHours((Number(hora) % 12) + (tarde.toLowerCase() === 'pm' ? 12 : 0), Number(minutos), 0, 0);
  if (fecha.getTime() < ahora.getTime() - 86_400_000) fecha.setFullYear(fecha.getFullYear() + 1);
  else if (!mes && fecha < ahora) fecha.setDate(fecha.getDate() + 1);
  return fecha.getTime() / 1000;
}

export function cuotaDelTexto(texto: string, ahora = new Date()): Cuota | null {
  const ventanas = [['five_hour', /Current session:\s*(\d+)% used([^\n]*)/], ['seven_day', /Current week \(all models\):\s*(\d+)% used([^\n]*)/]] as const;
  const leidas = ventanas.flatMap(([nombre, patron]) => {
    const partes = patron.exec(texto);
    return partes ? [[nombre, { usado: Number(partes[1]) / 100, reinicia: momento(partes[2], ahora) }]] : [];
  });
  return leidas.length ? Object.fromEntries(leidas) as Cuota : null;
}

let ultima: { cuando: number; cuota: Promise<Cuota | null> } | null = null;
let sinConsulta = false;

function preguntar(): Promise<Cuota | null> {
  const comando = comandoClaude();
  if (!comando) return Promise.resolve(null);
  const [programa, ...base] = comando;
  return new Promise((resolver) => {
    const proceso = execFile(programa, [...base, '-p', '/usage', '--model', 'haiku', '--strict-mcp-config', '--output-format', 'json'], { cwd: os.tmpdir(), windowsHide: true, timeout: 20_000 }, (_error, salida) => {
      try {
        const leido = JSON.parse(String(salida));
        const respuesta = Array.isArray(leido) ? leido.at(-1) : leido;
        if (respuesta.num_turns > 0) sinConsulta = true;
        resolver(cuotaDelTexto(String(respuesta.result ?? '')));
      } catch {
        resolver(null);
      }
    });
    proceso.stdin?.end();
  });
}

export function consultarCuota(recien = false): Promise<Cuota | null> {
  if (sinConsulta) return Promise.resolve(null);
  if (recien || !ultima || Date.now() - ultima.cuando > VIGENCIA) ultima = { cuando: Date.now(), cuota: preguntar() };
  return ultima.cuota;
}
