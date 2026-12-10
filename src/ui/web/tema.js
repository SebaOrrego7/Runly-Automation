import { icono, pintarIconos } from './iconos.js';

const TEMAS = [['claro', 'sun', 'Claro'], ['oscuro', 'moon', 'Oscuro'], ['noche', 'sparkles', 'Noche'], ['sistema', 'monitor', 'Sistema']];
const ACENTOS = [['runly', 36, 80], ['verde', 150, 195], ['azul', 255, 210], ['turquesa', 190, 140], ['rosa', 355, 45], ['naranja', 45, 85]];
const sistemaOscuro = matchMedia('(prefers-color-scheme: dark)');

function leer(clave, porDefecto) {
  const guardado = document.cookie.match(new RegExp(`(?:^|; )${clave}=([^;]*)`));
  return guardado?.[1] ?? localStorage.getItem(clave) ?? porDefecto;
}

function leerAcento() {
  const acento = leer('acento', 'runly');
  return ACENTOS.some(([valor]) => valor === acento) ? acento : 'runly';
}

function guardar(clave, valor) {
  document.cookie = `${clave}=${valor}; path=/; max-age=31536000; SameSite=Lax`;
  localStorage.setItem(clave, valor);
}

function aplicar() {
  const tema = leer('tema', 'oscuro');
  const real = tema === 'sistema' ? (sistemaOscuro.matches ? 'oscuro' : 'claro') : tema;
  const raiz = document.documentElement;
  const cambiar = () => {
    raiz.dataset.tema = real;
    raiz.dataset.acento = leerAcento();
  };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && raiz.dataset.tema && raiz.dataset.tema !== real) {
    document.startViewTransition(cambiar);
  } else {
    cambiar();
  }
}

function pintarPanel(panel) {
  const tema = leer('tema', 'oscuro');
  const acento = leerAcento();
  panel.innerHTML = `<h3>Apariencia</h3>
    <div class="segmentado" role="group" aria-label="Tema">${TEMAS.map(([valor, nombreIcono, etiqueta]) =>
      `<button type="button" data-tema="${valor}" aria-pressed="${valor === tema}">${icono(nombreIcono)}${etiqueta}</button>`).join('')}</div>
    <h3>Color</h3>
    <div class="muestras" role="group" aria-label="Color de acento">${ACENTOS.map(([valor, matiz, matiz2]) =>
      `<button type="button" class="muestra" style="--matiz:${matiz};--matiz2:${matiz2}" data-acento="${valor}" aria-pressed="${valor === acento}" aria-label="${valor}" title="${valor[0].toUpperCase()}${valor.slice(1)}"></button>`).join('')}</div>`;
  pintarIconos(panel);
}

export function iniciarTema() {
  aplicar();
  sistemaOscuro.addEventListener('change', aplicar);
  const panel = document.getElementById('panel-tema');
  pintarPanel(panel);
  panel.addEventListener('click', (evento) => {
    const tema = evento.target.closest('[data-tema]');
    const acento = evento.target.closest('[data-acento]');
    if (tema) guardar('tema', tema.dataset.tema);
    if (acento) guardar('acento', acento.dataset.acento);
    if (tema || acento) {
      aplicar();
      pintarPanel(panel);
    }
  });
}
