interface PasoCucumber {
  keyword?: string;
  name?: string;
  result?: { status?: string; error_message?: string };
  embeddings?: Array<{ mime_type?: string; media?: { type?: string }; data: string }>;
}

const LARGO = 140;

function recortar(texto: string): string {
  return texto.length > LARGO ? `${texto.slice(0, LARGO - 1).trimEnd()}…` : texto;
}

export function motivoCorto(salida: string): string {
  const limpio = salida.replace(/\u001b\[[0-9;]*m/g, '');
  if (/net::ERR_|ENOTFOUND|ECONNREFUSED|ECONNRESET/.test(limpio)) return 'El sistema no responde: revisa la VPN o la dirección.';
  const elemento = /getBy\w+\([^\n]*?name:\s*['"/]([^'"/\n]+)/.exec(limpio)?.[1]
    ?? /getBy\w+\(\s*['"/]([^'"/\n]+)['"/]\s*\)/.exec(limpio)?.[1]
    ?? /locator\(\s*['"]([^\n]+?)['"]\s*\)/.exec(limpio)?.[1];
  if (elemento && /Timeout|toBeVisible|waiting for|not found/i.test(limpio)) return recortar(`No encontró «${elemento}» en la pantalla.`);
  const lineas = limpio.split('\n').map((linea) => linea.trim()).filter(Boolean);
  const linea = lineas.find((item) => /error|expect|timeout|no se|falta/i.test(item)) ?? lineas.at(-1) ?? 'La prueba falló.';
  return recortar(linea.replace(/^(\w*Error:\s*)+/, ''));
}

export { partirPregunta } from '../web/pregunta.js';

export function resumenDeCucumber(texto: string): { motivo: string; imagen: Buffer | null } {
  let pasos: PasoCucumber[];
  try {
    pasos = (JSON.parse(texto) as Array<{ elements?: Array<{ steps?: PasoCucumber[] }> }>)
      .flatMap((feature) => feature.elements ?? []).flatMap((escenario) => escenario.steps ?? []);
  } catch {
    return { motivo: '', imagen: null };
  }
  const malo = pasos.find((paso) => ['failed', 'pending', 'undefined', 'ambiguous'].includes(paso.result?.status ?? ''));
  const explicacion: Record<string, string> = { pending: 'paso pendiente de escribir', undefined: 'paso sin definición', ambiguous: 'paso definido dos veces' };
  const motivo = malo ? `${(malo.keyword ?? '').trim()} ${malo.name ?? ''}: ${explicacion[malo.result?.status ?? ''] ?? (malo.result?.error_message ? motivoCorto(malo.result.error_message) : 'falló')}`.trim() : '';
  const imagen = pasos.flatMap((paso) => paso.embeddings ?? []).filter((item) => (item.mime_type ?? item.media?.type) === 'image/png').at(-1);
  return { motivo: motivo.slice(0, 300), imagen: imagen ? Buffer.from(imagen.data, 'base64') : null };
}
