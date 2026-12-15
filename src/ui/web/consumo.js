export const dolares = (cantidad) => `US$${cantidad.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function cifraDeTokens(tokens) {
  const corto = (valor, sufijo) => `${valor.toFixed(1).replace(/\.0$/, '').replace('.', ',')}${sufijo}`;
  if (tokens >= 1_000_000) return corto(tokens / 1_000_000, 'M');
  return tokens >= 1000 ? corto(tokens / 1000, 'k') : String(tokens);
}

const aproximado = (costo) => (costo < 0.01 ? '< US$0,01' : `≈ ${dolares(costo)}`);

export const porcentaje = (parte) => (parte < 1 ? '< 1 %' : `≈ ${Math.round(parte)} %`);

export function gastoDeLaCorrida({ costo = 0, tokens = 0, parte, cuota, enCurso }) {
  const sesion = parte?.five_hour;
  const semana = parte?.seven_day;
  const cuantos = `${cifraDeTokens(tokens)} tokens`;
  const dinero = costo ? aproximado(costo) : '';
  if (sesion !== undefined) {
    const detalle = [semana === undefined ? '' : `${porcentaje(semana)} de tu semana`, dinero].filter(Boolean).join(' · ');
    return { grande: porcentaje(sesion), de: 'de tu sesión', ancho: Math.min(100, sesion), tokens: cuantos, detalle };
  }
  if (enCurso && cuota?.five_hour) return { grande: tokens ? '… %' : '0 %', de: tokens ? 'midiendo tu sesión' : 'de tu sesión', ancho: 0, tokens: cuantos, detalle: dinero };
  return { grande: dinero || cuantos, de: '', ancho: null, tokens: dinero ? cuantos : '', detalle: '' };
}
