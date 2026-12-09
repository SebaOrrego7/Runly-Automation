import { esc, rutaArchivo } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const ICONOS = { passed: 'circle-check', failed: 'circle-x' };

function fila(paso, indice) {
  const foto = paso.captura ? `<img src="${rutaArchivo(paso.captura)}" alt="" loading="lazy">` : `<span class="sin-foto">${icono('image-off')}</span>`;
  return `<li><button type="button" class="paso-visto" data-indice="${indice}" data-resultado="${esc(paso.resultado)}">
    <span class="numero-visto">${paso.numero}</span>${foto}<span class="titulo-visto">${esc(paso.titulo)}</span>${icono(ICONOS[paso.resultado] ?? 'circle-dashed')}
  </button></li>`;
}

export function abrirPasosVistos(titulo, pasos) {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'pasos-dialogo';
  dialogo.setAttribute('closedby', 'any');
  dialogo.setAttribute('aria-label', `Cómo llegó: ${titulo}`);
  dialogo.innerHTML = `<header class="pasos-cabecera">
      <h2>${icono('route')}${esc(titulo)} <span class="texto-suave">· cómo llegó</span></h2>
      <button class="boton boton-fantasma" type="button" data-cerrar aria-label="Cerrar">${icono('x')}</button>
    </header>
    <div class="pasos-cuerpo">
      <ol class="lista-vistos">${pasos.map(fila).join('')}</ol>
      <figure class="foto-visto">
        <div class="marco-visto"></div>
        <figcaption>
          <button class="boton boton-fantasma" type="button" data-mover="-1" aria-label="Paso anterior">${icono('chevron-left')}</button>
          <span class="leyenda-visto"></span>
          <button class="boton boton-fantasma" type="button" data-mover="1" aria-label="Paso siguiente">${icono('chevron-right')}</button>
        </figcaption>
      </figure>
    </div>`;
  pintarIconos(dialogo);
  const filas = [...dialogo.querySelectorAll('.paso-visto')];
  const marco = dialogo.querySelector('.marco-visto');
  const leyenda = dialogo.querySelector('.leyenda-visto');
  let actual = 0;
  const elegir = (indice) => {
    actual = Math.max(0, Math.min(pasos.length - 1, indice));
    const paso = pasos[actual];
    filas.forEach((boton, posicion) => boton.toggleAttribute('aria-current', posicion === actual));
    filas[actual].scrollIntoView({ block: 'nearest' });
    marco.dataset.resultado = paso.resultado;
    marco.innerHTML = paso.captura
      ? `<img src="${rutaArchivo(paso.captura)}" alt="Pantalla del paso ${paso.numero}">`
      : `<p class="vacio">${icono('image-off')}Este paso no tiene foto.</p>`;
    pintarIconos(marco);
    leyenda.innerHTML = `<strong>Paso ${paso.numero} de ${pasos.length}</strong> ${esc(paso.titulo)}`;
  };
  dialogo.addEventListener('click', (evento) => {
    const fila = evento.target.closest('.paso-visto');
    const mover = evento.target.closest('[data-mover]');
    if (fila) elegir(Number(fila.dataset.indice));
    if (mover) elegir(actual + Number(mover.dataset.mover));
    if (evento.target.closest('[data-cerrar]') || evento.target === dialogo) dialogo.close();
  });
  dialogo.addEventListener('keydown', (evento) => {
    const paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[evento.key];
    if (!paso) return;
    evento.preventDefault();
    elegir(actual + paso);
    filas[actual].focus();
  });
  dialogo.addEventListener('close', () => dialogo.remove());
  document.body.append(dialogo);
  dialogo.showModal();
  const fallido = pasos.findIndex((paso) => paso.resultado === 'failed');
  elegir(fallido === -1 ? pasos.length - 1 : fallido);
  filas[actual].focus();
}
