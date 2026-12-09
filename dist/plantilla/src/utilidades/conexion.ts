const CAUSAS: Array<[patron: RegExp, mensaje: string]> = [
  [/ERR_NAME_NOT_RESOLVED/, 'No se encuentra la dirección. Conéctate a la VPN; si ya lo estás, revisa la URL.'],
  [/Timeout|TIMED_OUT/i, 'El sistema no responde. Conéctate a la VPN y vuelve a intentar.'],
  [/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_ADDRESS_UNREACHABLE/, 'Sin conexión. Revisa tu internet o la VPN.'],
  [/ERR_CONNECTION/, 'El servidor rechazó o cortó la conexión. Revisa la VPN, la URL y que el ambiente esté arriba.'],
  [/ERR_PROXY|ERR_TUNNEL/, 'Falló el proxy. Revisa tu conexión o la VPN.'],
  [/ERR_CERT|ERR_SSL/, 'Hay un problema con el certificado del sitio. Revisa la URL.'],
  [/invalid URL/i, 'La URL está mal escrita. Debe empezar con https://'],
];

export function explicarFalloDeCarga(detalle: string): string {
  return CAUSAS.find(([patron]) => patron.test(detalle))?.[1]
    ?? 'No se pudo abrir el sistema. Revisa la URL y la VPN.';
}

export function explicarCodigoHttp(codigo: number): string | null {
  if (codigo === 404) return 'La página no existe (404). Revisa la URL.';
  if (codigo === 403) return 'Acceso denegado (403). Conéctate a la VPN o revisa tus permisos.';
  if (codigo >= 500) return `El sistema está con errores (${codigo}). Avisa al equipo del ambiente e intenta más tarde.`;
  return null;
}
