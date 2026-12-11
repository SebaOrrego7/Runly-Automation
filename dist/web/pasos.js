export function ultimoRequerimiento() {
  return localStorage.getItem('ultimoRequerimiento');
}

let indicador = null;
let observador = null;

function colocarIndicador(barra, animar) {
  const lista = barra.querySelector('ol');
  const actual = barra.querySelector('a.actual');
  if (!indicador || !lista.contains(indicador)) {
    indicador = document.createElement('span');
    indicador.className = 'indicador-paso';
    indicador.setAttribute('aria-hidden', 'true');
    lista.prepend(indicador);
  }
  if (!actual || actual.offsetWidth === 0) {
    indicador.style.opacity = '0';
    return;
  }
  lista.classList.toggle('animable', animar);
  indicador.style.opacity = '1';
  indicador.style.translate = `${actual.parentElement.offsetLeft + actual.offsetLeft}px ${actual.parentElement.offsetTop + actual.offsetTop}px`;
  indicador.style.width = `${actual.offsetWidth}px`;
  indicador.style.height = `${actual.offsetHeight}px`;
}

export function marcarPaso(actual, existente) {
  const requerimiento = ultimoRequerimiento();
  const enlaceReq = requerimiento ? `#/req/${encodeURIComponent(requerimiento)}` : null;
  const crear = requerimiento ? `#/automatizar/${encodeURIComponent(requerimiento)}` : null;
  const destinos = { 1: '#/', 2: requerimiento ? `#/preparar/${encodeURIComponent(requerimiento)}` : null, 3: crear, 4: enlaceReq, 5: '#/documentacion' };
  const barra = document.querySelector('.pasos-guia');
  const hechos = actual === 2 ? 1 : requerimiento ? Math.min(4, Math.max(0, (actual ?? 1) - 1)) : 0;
  barra.style.setProperty('--avance', String(hechos / 4));
  barra.classList.toggle('sin-paso', !actual);
  for (const enlace of barra.querySelectorAll('[data-paso]')) {
    const numero = Number(enlace.dataset.paso);
    enlace.parentElement.hidden = Boolean(existente) && numero === 4;
    enlace.querySelector('.paso-numero').textContent = existente && numero === 5 ? '4' : String(numero);
    const estado = !actual ? '' : numero === actual ? 'actual' : numero < actual && numero <= hechos ? 'hecho' : '';
    enlace.className = estado;
    if (numero === actual) enlace.setAttribute('aria-current', 'step');
    else enlace.removeAttribute('aria-current');
    const destino = destinos[numero];
    if (destino && numero !== actual) enlace.href = destino;
    else enlace.removeAttribute('href');
    if (!destino && numero !== actual) {
      enlace.setAttribute('aria-disabled', 'true');
      enlace.title = numero === 2 ? 'Aparece al subir un Excel' : 'Sube un Excel primero';
    } else {
      enlace.removeAttribute('aria-disabled');
      enlace.removeAttribute('title');
    }
  }
  const primera = !indicador;
  colocarIndicador(barra, !primera);
  if (!observador) {
    observador = new ResizeObserver(() => colocarIndicador(barra, false));
    observador.observe(barra.querySelector('ol'));
    document.fonts?.ready.then(() => colocarIndicador(barra, false));
  }
}
