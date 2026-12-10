import { icono, pintarIconos } from './iconos.js';

const nombreDeCorrida = (enCurso) => (enCurso ? 'En vivo' : 'Última corrida');

export function pestanasPlan(requerimiento, activa, enCurso) {
  const plan = encodeURIComponent(requerimiento);
  const enlace = (id, destino, dibujo, nombre) => `<a href="${destino}" data-pestana-plan="${id}" ${id === activa ? 'aria-current="page"' : ''}>${icono(dibujo)}<span>${nombre}</span></a>`;
  return `<nav class="pestanas pestanas-plan" aria-label="Vistas del plan">
    ${enlace('casos', `#/req/${plan}?ver=casos`, 'file-text', 'Casos')}
    ${enlace('corrida', `#/automatizar/${plan}`, 'globe', nombreDeCorrida(enCurso))}
  </nav>`;
}

export function actualizarPestanas(contenedor, enCurso) {
  const nombre = contenedor.querySelector('[data-pestana-plan="corrida"] span');
  if (nombre) nombre.textContent = nombreDeCorrida(enCurso);
  const nav = contenedor.querySelector('.pestanas-plan');
  if (nav) pintarIconos(nav);
}
