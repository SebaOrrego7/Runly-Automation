export interface Abierto {
  puerto: number;
  carpeta: string;
}

async function pedir<T>(puerto: number, ruta: string, metodo = 'GET'): Promise<T | null> {
  const base = `http://127.0.0.1:${puerto}`;
  try {
    const respuesta = await fetch(`${base}${ruta}`, { method: metodo, headers: { Origin: base }, signal: AbortSignal.timeout(2000) });
    return await respuesta.json() as T;
  } catch {
    return null;
  }
}

export async function cerrarAbiertos(puertos: number[], forzar = false): Promise<{ cerrados: Abierto[]; ocupados: Abierto[] }> {
  const cerrados: Abierto[] = [];
  const ocupados: Abierto[] = [];
  await Promise.all(puertos.map(async (puerto) => {
    if (!(await pedir<{ ok?: boolean }>(puerto, '/api/salud'))?.ok) return;
    const proyecto = await pedir<{ ruta?: string }>(puerto, '/api/proyecto');
    if (!proyecto?.ruta) return;
    const abierto = { puerto, carpeta: proyecto.ruta };
    const estado = await pedir<{ automatizacion?: { enCurso?: boolean } }>(puerto, '/api/automatizacion');
    if (estado?.automatizacion?.enCurso && !forzar) ocupados.push(abierto);
    else if (await pedir(puerto, '/api/apagar', 'POST')) cerrados.push(abierto);
  }));
  return { cerrados, ocupados };
}
