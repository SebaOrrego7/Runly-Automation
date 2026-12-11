import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, LaunchOptions, Page } from 'playwright';
import { get } from '../config/config';

const AJUSTES_RED_PRIVADA = '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn,'
  + 'PrivateNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,'
  + 'PrivateNetworkAccessPermissionPrompt';

export const EN_VIVO = 'AUTOMATIZADOR_EN_VIVO';
export type ModoEnVivo = 'sin-ventana' | 'escondida';
const FUERA_DE_PANTALLA = ['--window-position=-32000,-32000', '--window-size=1920,1080'];
export const ARCHIVO_EN_VIVO = path.resolve('target', 'ui', 'vivo.jpg');

const INSTALACIONES = {
  chrome: { windows: ['Google', 'Chrome', 'Application', 'chrome.exe'], mac: 'Google Chrome.app', linux: '/opt/google/chrome/chrome' },
  msedge: { windows: ['Microsoft', 'Edge', 'Application', 'msedge.exe'], mac: 'Microsoft Edge.app', linux: '/opt/microsoft/msedge/msedge' },
};

export function navegadorInstalado(canal: keyof typeof INSTALACIONES, plataforma: NodeJS.Platform = process.platform, entorno: NodeJS.ProcessEnv = process.env, existe: (ruta: string) => boolean = fs.existsSync): boolean {
  const { windows, mac, linux } = INSTALACIONES[canal];
  if (plataforma === 'darwin') return [`/Applications/${mac}`, path.join(entorno.HOME ?? '', 'Applications', mac)].some(existe);
  if (plataforma !== 'win32') return existe(linux);
  return [entorno.ProgramFiles, entorno['ProgramFiles(x86)'], entorno.LOCALAPPDATA].some((base) => Boolean(base) && existe(path.join(base!, ...windows)));
}

export function canalElegido(preferido: string, hay: (canal: keyof typeof INSTALACIONES) => boolean = navegadorInstalado): string {
  return preferido === 'chrome' && !hay('chrome') && hay('msedge') ? 'msedge' : preferido;
}

export function nombreDelCanal(): string {
  return canalElegido(get('navegador.canal', 'chrome'));
}

export function nombreDelNavegador(): string {
  const canal = nombreDelCanal();
  return canal === 'chromium' ? 'Chromium' : canal === 'msedge' ? 'Edge' : 'Chrome';
}

export function ejecutaSinVentana(): boolean {
  return get('headless', 'false').toLowerCase() === 'true';
}

export function opcionesDeLanzamiento(headless: boolean, modo = process.env[EN_VIVO]): LaunchOptions {
  const canal = nombreDelCanal();
  const sinVentana = headless || Boolean(modo && modo !== 'escondida');
  return {
    channel: canal === 'chromium' ? undefined : canal,
    headless: sinVentana,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--disable-notifications',
      '--disable-infobars',
      AJUSTES_RED_PRIVADA,
      ...(sinVentana ? [] : modo === 'escondida' ? FUERA_DE_PANTALLA : ['--start-maximized']),
    ],
  };
}

export async function transmitir(pagina: Page, alCuadro: (cuadro: Buffer) => void): Promise<() => Promise<void>> {
  const sesion = await pagina.context().newCDPSession(pagina);
  sesion.on('Page.screencastFrame', ({ data, sessionId }) => {
    alCuadro(Buffer.from(data, 'base64'));
    sesion.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  await sesion.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1440 });
  return () => sesion.send('Page.stopScreencast').then(() => undefined, () => undefined);
}

export function guardarCuadro(cuadro: Buffer): void {
  const temporal = `${ARCHIVO_EN_VIVO}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(ARCHIVO_EN_VIVO), { recursive: true });
    fs.writeFileSync(temporal, cuadro);
    fs.renameSync(temporal, ARCHIVO_EN_VIVO);
  } catch {
    fs.rmSync(temporal, { force: true });
  }
}

export async function abrirNavegador(headless: boolean): Promise<Browser> {
  const { chromium } = await import('playwright');
  return chromium.launch(opcionesDeLanzamiento(headless));
}
