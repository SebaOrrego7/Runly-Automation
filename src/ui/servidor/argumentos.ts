const CON_VALOR = new Set(['--puerto', '--ruta']);
const SOLOS = new Set(['--lanzar', '--sin-abrir', '--oculto', '--plantilla', '--cerrar', '--forzar', '--actualizar', '--sin-actualizar']);

export const AYUDA = `Uso: node runly.cjs [opción]

  (sin opción)   Abre Runly en esta carpeta
  --lanzar       Abre Runly y deja la terminal libre
  --cerrar       Cierra los Runly abiertos (--forzar si están automatizando)
  --actualizar   Instala la última versión
  --version      Muestra la versión
  --puerto N     Usa ese puerto
  --sin-abrir    No abre el navegador`;

export function revisarArgumentos(argumentos: string[], version: string): { texto: string; codigo: number } | null {
  if (argumentos.some((argumento) => ['--version', '-v'].includes(argumento))) return { texto: `Runly ${version}`, codigo: 0 };
  if (argumentos.some((argumento) => ['--ayuda', '--help', '-h'].includes(argumento))) return { texto: AYUDA, codigo: 0 };
  const desconocido = argumentos.find((argumento, indice) => !SOLOS.has(argumento) && !CON_VALOR.has(argumento) && !CON_VALOR.has(argumentos[indice - 1]));
  if (desconocido) return { texto: `No conozco la opción ${desconocido}.\n\n${AYUDA}`, codigo: 1 };
  const puerto = argumentos[argumentos.indexOf('--puerto') + 1];
  if (argumentos.includes('--puerto') && !(Number.isInteger(Number(puerto)) && Number(puerto) > 0 && Number(puerto) < 65536)) return { texto: '--puerto necesita un número entre 1 y 65535.', codigo: 1 };
  return null;
}
