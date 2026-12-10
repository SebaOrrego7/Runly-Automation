export interface CasoDelInforme {
  id: string;
  nombre: string;
  estado: string;
  motivo?: string;
  fecha?: string;
  captura?: Buffer | null;
}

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

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (caracter) => `&#${caracter.charCodeAt(0)};`).replaceAll('&#60;', '&lt;').replaceAll('&#62;', '&gt;');
}

export function informeDelPlan(titulo: string, casos: CasoDelInforme[]): string {
  const cuenta = (estado: string): number => casos.filter((caso) => caso.estado === estado).length;
  const pasaron = cuenta('pasó');
  const fallaron = cuenta('falló');
  const filas = casos.map((caso) => {
    const clase = caso.estado === 'pasó' ? 'ok' : caso.estado === 'falló' ? 'mal' : 'pendiente';
    const etiqueta = caso.estado === 'pasó' ? 'Pasó' : caso.estado === 'falló' ? 'Falló' : 'Sin ejecutar';
    return `<article class="${clase}"><header><strong>${escapar(caso.id)}</strong><span>${escapar(caso.nombre)}</span><em>${etiqueta}</em></header>
${caso.fecha ? `<p>${escapar(new Date(caso.fecha).toLocaleString('es-CL'))}</p>` : ''}${caso.estado === 'falló' && caso.motivo ? `<p>${escapar(caso.motivo)}</p>` : ''}${caso.estado === 'falló' && caso.captura ? `<img alt="Pantalla al fallar ${escapar(caso.id)}" src="data:image/png;base64,${caso.captura.toString('base64')}">` : ''}</article>`;
  }).join('\n');
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Informe ${escapar(titulo)}</title>
<style>body{margin:0 auto;max-width:860px;padding:32px 20px;font-family:system-ui,sans-serif;color:#1d1638;background:#f5f1ff}h1{margin:0 0 4px}article{margin-top:12px;padding:16px 18px;border-radius:14px;background:#fff}header{display:flex;gap:12px;align-items:baseline}header span{flex:1}em{font-style:normal;font-weight:700}.ok em{color:#06714a}.mal em{color:#b3123b}.pendiente em{color:#5b5578}p{margin:8px 0 0}img{display:block;max-width:100%;margin-top:10px;border:1px solid #ddd8f0;border-radius:10px}</style></head>
<body><h1>${escapar(titulo)}</h1><p>${pasaron} pasaron, ${fallaron} fallaron, ${casos.length - pasaron - fallaron} sin ejecutar</p>
${filas}
</body></html>
`;
}
