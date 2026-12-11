import { explicarCodigoHttp, explicarFalloDeCarga } from '../utilidades/conexion';
import { abrirNavegador } from '../utilidades/navegador';
import { get } from '../config/config';

const TIMEOUT_CONEXION = 20_000;

async function revisarConexion(url: string): Promise<string | null> {
  const navegador = await abrirNavegador(false);
  try {
    const pagina = await navegador.newPage({ ignoreHTTPSErrors: true });
    const respuesta = await pagina.goto(url, { timeout: TIMEOUT_CONEXION, waitUntil: 'domcontentloaded' });
    return respuesta ? explicarCodigoHttp(respuesta.status()) : null;
  } catch (error) {
    return explicarFalloDeCarga(String(error));
  } finally {
    await navegador.close();
  }
}

async function principal(): Promise<void> {
  const url = process.argv[2] ?? get('app.url');
  const problema = await revisarConexion(url);
  console.log(problema ? `SIN CONEXIÓN: ${problema}\nURL: ${url}` : `CONEXIÓN OK: ${url}`);
  if (problema) process.exitCode = 1;
}

principal().catch((error) => {
  console.error(`No se pudo abrir el navegador. Revisa que Google Chrome o Microsoft Edge estén instalados.\n${error}`);
  process.exitCode = 1;
});
