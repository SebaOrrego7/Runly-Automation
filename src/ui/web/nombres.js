const RELLENO = new Set(['plan', 'de', 'del', 'la', 'el', 'los', 'las', 'para', 'prueba', 'pruebas', 'caso', 'casos', 'matriz', 'qa', 'test', 'tests', 'copia', 'final', 'version', 'excel', 'documento']);

export function moduloSugerido(archivo, requerimiento) {
  const palabras = (archivo ?? '').replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(new RegExp(String(requerimiento ?? '').replace(/[^\w-]/g, '') || '(?!)', 'ig'), ' ')
    .split(/[^A-Za-z0-9]+/)
    .filter((palabra) => /^[A-Za-z]{2,}$/.test(palabra) && !RELLENO.has(palabra.toLowerCase()));
  if (palabras.length === 0 || palabras.length > 3) return 'general';
  return palabras.map((palabra, indice) => (indice ? palabra[0].toUpperCase() + palabra.slice(1).toLowerCase() : palabra.toLowerCase())).join('');
}

export function nombreDelPdf(titulo, ejemplo) {
  const nombre = ejemplo ? `${titulo} - ${ejemplo}` : titulo;
  return nombre.replace(/[\\/:*?"<>|]/g, '_');
}

export function rutaDelPdf({ rutaFeature, titulo, ejemplo, esquema }) {
  const carpeta = `target/evidencias-pdf/${rutaFeature}`;
  if (esquema && !ejemplo) return `${carpeta}/${rutaFeature.split('/').pop()} - feature completo.pdf`;
  return `${carpeta}/${nombreDelPdf(titulo, ejemplo)}.pdf`;
}
