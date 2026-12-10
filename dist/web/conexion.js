const VIGENCIA = 5 * 60_000;

function destino(estado) {
  const direccion = estado.url ?? /https?:\/\/\S+/.exec(estado.mensaje ?? '')?.[0];
  try {
    return new URL(direccion).host;
  } catch {
    return 'el sistema';
  }
}

export function estadoDeConexion(estado, ahora = Date.now()) {
  if (!estado || ahora - Date.parse(estado.fecha) > VIGENCIA) return { clase: '', titulo: 'Probar sistema' };
  if (estado.sinUrl) return { clase: '', titulo: 'Falta la URL' };
  return estado.ok ? { clase: 'conexion-ok', titulo: `Abre ${destino(estado)}` } : { clase: 'conexion-falla', titulo: `No abre ${destino(estado)}` };
}
