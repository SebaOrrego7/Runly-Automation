export const dolares = (cantidad) => `US$${cantidad.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function cifraDeTokens(tokens) {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)} M`;
  return tokens >= 1000 ? `${Math.round(tokens / 1000)} mil` : String(tokens);
}

const aproximado = (costo) => (costo < 0.01 ? '< US$0,01' : `≈ ${dolares(costo)}`);

export const porcentaje = (parte) => (parte < 1 ? '< 1 %' : `≈ ${Math.round(parte)} %`);

export function gastoDeLaCorrida({ costo = 0, tokens = 0, parte }) {
  const sesion = parte?.five_hour;
  const semana = parte?.seven_day;
  const cifras = [semana === undefined ? '' : `${porcentaje(semana)} de tu semana`, costo ? aproximado(costo) : '', `${cifraDeTokens(tokens)} tokens`];
  if (sesion === undefined) return { grande: costo ? aproximado(costo) : `${cifraDeTokens(tokens)} tokens`, de: '', ancho: null, detalle: costo ? `${cifraDeTokens(tokens)} tokens` : '' };
  return { grande: porcentaje(sesion), de: 'de tu sesión', ancho: Math.min(100, sesion), detalle: cifras.filter(Boolean).join(' · ') };
}
