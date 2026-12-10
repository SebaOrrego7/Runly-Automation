import * as path from 'node:path';
import type { BrowserContext, Locator, Page } from 'playwright';
import { RAIZ } from './archivos';
import { ErrorDeUsuario } from './rutas';

const GUION = `(() => {
  if (window.__runly) return;
  window.__runly = true;
  const limpiar = (texto) => (texto || '').replace(/\\s+/g, ' ').trim();
  let activo = false;
  let marcado = null;
  let barra = null;
  const pintar = () => {
    barra.textContent = activo ? 'Haz clic en el elemento (Esc para salir)' : 'Elegir elemento para Runly';
    barra.style.background = activo ? '#ff2e93' : '#170b3b';
  };
  const quitarMarca = () => { if (marcado) marcado.style.outline = marcado.dataset.runlyAntes || ''; marcado = null; };
  const montar = () => {
    barra = document.createElement('button');
    barra.type = 'button';
    barra.dataset.runlyBarra = '';
    barra.style.cssText = 'position:fixed;z-index:2147483647;right:16px;bottom:16px;padding:14px 20px;border:2px solid #fff;border-radius:999px;color:#fff;font:600 14px system-ui;cursor:pointer';
    barra.addEventListener('click', () => { activo = !activo; quitarMarca(); pintar(); });
    pintar();
    document.documentElement.append(barra);
  };
  const ruta = (elemento) => {
    const partes = [];
    for (let actual = elemento; actual && actual.nodeType === 1 && actual !== document.body; actual = actual.parentElement) {
      if (actual.id && !/\\d{4,}|:/.test(actual.id)) { partes.unshift('#' + CSS.escape(actual.id)); break; }
      const hermanos = [...actual.parentElement.children].filter((otro) => otro.tagName === actual.tagName);
      partes.unshift(actual.tagName.toLowerCase() + (hermanos.length > 1 ? ':nth-of-type(' + (hermanos.indexOf(actual) + 1) + ')' : ''));
    }
    return partes.join(' > ');
  };
  const candidatos = (elemento) => {
    const etiqueta = limpiar(elemento.labels?.[0]?.textContent || elemento.getAttribute('aria-label'));
    const texto = limpiar(elemento.innerText || elemento.value || elemento.getAttribute('aria-label'));
    const tipo = elemento.type;
    const lista = [];
    if (elemento.matches('button, [role=button], input[type=submit], input[type=button]') && texto) lista.push('boton:' + texto);
    else if (elemento.matches('a[href]') && texto) lista.push('enlace:' + texto);
    else if (tipo === 'checkbox' && etiqueta) lista.push('casilla:' + etiqueta);
    else if (elemento.matches('select') && etiqueta) lista.push('lista:' + etiqueta);
    else if (elemento.matches('input, textarea') && etiqueta) lista.push('campo:' + etiqueta);
    if (elemento.id && !/\\d{4,}|:/.test(elemento.id)) lista.push('css:#' + CSS.escape(elemento.id));
    for (const atributo of ['data-testid', 'name']) {
      const valor = elemento.getAttribute(atributo);
      if (valor) lista.push('css:' + elemento.tagName.toLowerCase() + '[' + atributo + '="' + valor.replaceAll('"', '\\\\"') + '"]');
    }
    if (!elemento.matches('input, select, textarea') && texto && texto.length <= 60) lista.push('texto:' + texto);
    lista.push('css:' + ruta(elemento));
    return lista;
  };
  document.addEventListener('mouseover', (evento) => {
    if (!activo || evento.target.closest('[data-runly-barra]')) return;
    quitarMarca();
    marcado = evento.target;
    marcado.dataset.runlyAntes = marcado.style.outline;
    marcado.style.outline = '3px solid #ff2e93';
  }, true);
  for (const nombre of ['pointerdown', 'mousedown', 'mouseup']) {
    document.addEventListener(nombre, (evento) => {
      if (activo && !evento.target.closest('[data-runly-barra]')) { evento.preventDefault(); evento.stopPropagation(); }
    }, true);
  }
  document.addEventListener('click', (evento) => {
    if (!activo || evento.target.closest('[data-runly-barra]')) return;
    evento.preventDefault();
    evento.stopPropagation();
    const elemento = evento.target.closest('button, a[href], input, select, textarea, label, [role=button]') || evento.target;
    const destino = elemento.matches('label') && elemento.control ? elemento.control : elemento;
    quitarMarca();
    activo = false;
    pintar();
    window.runlyElegido(candidatos(destino));
  }, true);
  document.addEventListener('keydown', (evento) => { if (evento.key === 'Escape' && activo) { activo = false; quitarMarca(); pintar(); } }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();`;

function buscar(pagina: Page, valor: string): Locator {
  const [tipo, ...resto] = valor.split(':');
  const nombre = resto.join(':');
  if (tipo === 'boton') return pagina.getByRole('button', { name: nombre });
  if (tipo === 'enlace') return pagina.getByRole('link', { name: nombre });
  if (tipo === 'casilla') return pagina.getByRole('checkbox', { name: nombre });
  if (tipo === 'lista') return pagina.getByRole('combobox', { name: nombre });
  if (tipo === 'campo') return pagina.getByLabel(nombre);
  if (tipo === 'texto') return pagina.getByText(nombre);
  return pagina.locator(nombre);
}

let contexto: BrowserContext | null = null;
let esperando: { resolver: (valor: string) => void; rechazar: (error: Error) => void } | null = null;

function soltar(error: string): void {
  esperando?.rechazar(new ErrorDeUsuario(error));
  esperando = null;
}

export async function cerrarSelector(): Promise<void> {
  soltar('Se canceló la selección.');
  await contexto?.close().catch(() => undefined);
  contexto = null;
}

async function abrir(url: string, oculto: boolean): Promise<BrowserContext> {
  const { chromium } = await import('playwright');
  const carpeta = path.join(RAIZ, 'target', 'runly', 'selector');
  const opciones = { headless: oculto, viewport: null, ignoreHTTPSErrors: true, bypassCSP: true };
  const nuevo = await chromium.launchPersistentContext(carpeta, { ...opciones, channel: 'chrome' }).catch(() => chromium.launchPersistentContext(carpeta, opciones));
  await nuevo.exposeBinding('runlyElegido', async ({ page, frame }, candidatos: string[]) => {
    const pendiente = esperando;
    if (!pendiente) return;
    esperando = null;
    if (frame !== page.mainFrame()) return pendiente.rechazar(new ErrorDeUsuario('Ese elemento está dentro de un marco (iframe): escríbelo a mano.'));
    for (const candidato of candidatos) {
      if (await buscar(page, candidato).count().catch(() => 0) === 1) return pendiente.resolver(candidato);
    }
    pendiente.resolver(candidatos.at(-1) ?? '');
  });
  await nuevo.addInitScript(GUION);
  nuevo.on('close', () => {
    contexto = null;
    soltar('Se cerró la ventana antes de elegir.');
  });
  const pagina = nuevo.pages()[0] ?? await nuevo.newPage();
  if (url) await pagina.goto(url, { timeout: 30_000 }).catch(() => undefined);
  return nuevo;
}

export async function elegirElemento(url: string, oculto = false, alAbrir?: (pagina: Page) => Promise<void>): Promise<string> {
  soltar('Se pidió otra selección.');
  contexto ??= await abrir(url, oculto);
  const pagina = contexto.pages().at(-1) ?? await contexto.newPage();
  await pagina.bringToFront();
  const elegido = new Promise<string>((resolver, rechazar) => {
    esperando = { resolver, rechazar };
    setTimeout(() => esperando?.resolver === resolver && soltar('Pasaron 5 minutos sin elegir.'), 300_000).unref();
  });
  await alAbrir?.(pagina);
  return elegido;
}
