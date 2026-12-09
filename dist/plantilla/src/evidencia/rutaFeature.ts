export function rutaDelFeature(archivo: string): string {
  const normalizada = archivo.split('\\').join('/');
  const marca = 'src/features/';
  const inicio = normalizada.lastIndexOf(marca);
  const relativa = inicio >= 0 ? normalizada.slice(inicio + marca.length) : normalizada.split('/').pop() ?? normalizada;
  return relativa.replace(/\.spec\.[cm]?[jt]s$/, '');
}

export function nombreDelEscenario(prueba: { title: string; titlePath: string[] }): string {
  const grupos = prueba.titlePath.slice(1, -1);
  return grupos.length > 1 ? `${grupos[grupos.length - 1]} - ${prueba.title}` : prueba.title;
}
