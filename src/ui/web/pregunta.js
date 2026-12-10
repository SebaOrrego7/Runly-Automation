const LARGO = 140;

function recortar(texto) {
  return texto.length > LARGO ? `${texto.slice(0, LARGO - 1).trimEnd()}…` : texto;
}

export function partirPregunta(pregunta) {
  const entera = pregunta.trim();
  const corte = entera.indexOf(' | ');
  if (corte > 0) return { texto: recortar(entera.slice(0, corte).trim()), detalle: entera.slice(corte + 3).trim() };
  if (entera.length <= LARGO) return { texto: entera };
  const caso = /^[A-Z]+\d+(?:, paso \d+)?/.exec(entera)?.[0];
  const causa = /\bporque\s+([\s\S]+)/.exec(entera)?.[1]?.split(/[(;?]|, | y /)[0].trim();
  const texto = causa ? `${caso ? `${caso}: ` : ''}${causa}.` : entera;
  return { texto: recortar(texto), detalle: entera };
}
