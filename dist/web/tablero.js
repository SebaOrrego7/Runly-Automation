export function vecinas({ ancho, alto }, indice) {
  const x = indice % ancho;
  const y = Math.floor(indice / ancho);
  const lista = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx >= 0 && x + dx < ancho && y + dy >= 0 && y + dy < alto) lista.push(indice + dx + dy * ancho);
    }
  }
  return lista;
}

export function crearTablero(ancho, alto, bugs, seguro, azar = Math.random) {
  const tablero = { ancho, alto, celdas: Array.from({ length: ancho * alto }, () => ({ bug: false, cerca: 0, abierta: false, marcada: false })) };
  const libres = new Set([seguro, ...vecinas(tablero, seguro)]);
  const candidatas = tablero.celdas.map((_, indice) => indice).filter((indice) => !libres.has(indice));
  for (let puestos = 0; puestos < bugs && candidatas.length; puestos++) {
    const [indice] = candidatas.splice(Math.floor(azar() * candidatas.length), 1);
    tablero.celdas[indice].bug = true;
  }
  tablero.celdas.forEach((celda, indice) => {
    celda.cerca = vecinas(tablero, indice).filter((otra) => tablero.celdas[otra].bug).length;
  });
  return tablero;
}

export function destapar(tablero, indice) {
  if (tablero.celdas[indice].bug) return 'bug';
  const pendientes = [indice];
  while (pendientes.length) {
    const actual = pendientes.pop();
    const celda = tablero.celdas[actual];
    if (celda.abierta) continue;
    celda.abierta = true;
    celda.marcada = false;
    if (!celda.cerca) pendientes.push(...vecinas(tablero, actual));
  }
  return 'sigue';
}

export function ganado(tablero) {
  return tablero.celdas.every((celda) => celda.bug || celda.abierta);
}
