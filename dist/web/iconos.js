const NOMBRES = [
  'eye', 'eye-off', 'mouse-pointer-click', 'terminal', 'maximize-2', 'minimize-2',
  'list-checks', 'pencil', 'images', 'wifi-off', 'refresh-cw', 'search', 'play', 'square',
  'circle-check', 'circle-x', 'circle-dashed', 'ban', 'bug', 'triangle-alert', 'file-spreadsheet',
  'upload', 'chevron-down', 'chevron-up', 'chevron-right', 'file-text', 'external-link', 'terminal', 'plus', 'save', 'check', 'x',
  'type', 'notebook-text', 'folder-open', 'trash-2', 'arrow-up', 'arrow-down', 'circle-help', 'shield-check',
  'circle', 'folder-plus', 'arrow-right', 'arrow-left', 'file-up', 'history', 'monitor', 'route', 'sparkles', 'send', 'user-round', 'log-out', 'sun', 'moon', 'pause', 'footprints', 'app-window', 'globe', 'file-code', 'coins', 'settings', 'image-off', 'chevron-left', 'folder-archive', 'graduation-cap', 'message-circle-question', 'copy', 'crosshair', 'info', 'download', 'camera', 'move', 'arrow-up-right', 'undo-2'];

const cache = new Map();

export async function cargarIconos() {
  await Promise.all(NOMBRES.map(async (nombre) => {
    const texto = await fetch(`/iconos/${nombre}.svg`).then((respuesta) => respuesta.text()).catch(() => '');
    const svg = texto.replace(/<!--.*?-->/s, '').trim()
      .replace('<svg', '<svg aria-hidden="true" focusable="false"')
      .replace(/\s(width|height)="24"/g, '');
    cache.set(nombre, svg);
  }));
}

export function icono(nombre, clase = '') {
  const svg = cache.get(nombre) ?? '';
  return clase ? svg.replace('class="', `class="${clase} `) : svg;
}

export function pintarIconos(raiz = document) {
  for (const elemento of raiz.querySelectorAll('[data-icono]')) {
    elemento.innerHTML = icono(elemento.dataset.icono);
    elemento.classList.add('icono');
    elemento.removeAttribute('data-icono');
  }
}
