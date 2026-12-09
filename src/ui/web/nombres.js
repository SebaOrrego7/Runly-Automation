export function nombreDelPdf(titulo, ejemplo) {
  const nombre = ejemplo ? `${titulo} - ${ejemplo}` : titulo;
  return nombre.replace(/[\\/:*?"<>|]/g, '_');
}

export function rutaDelPdf({ rutaFeature, titulo, ejemplo, esquema }) {
  const carpeta = `target/evidencias-pdf/${rutaFeature}`;
  if (esquema && !ejemplo) return `${carpeta}/${rutaFeature.split('/').pop()} - feature completo.pdf`;
  return `${carpeta}/${nombreDelPdf(titulo, ejemplo)}.pdf`;
}
