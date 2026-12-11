export function ultimoRequerimiento() {
  return localStorage.getItem('ultimoRequerimiento');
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
}
