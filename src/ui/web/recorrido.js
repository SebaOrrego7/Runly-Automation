import { esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const PASOS = [
  {
    selector: '#zona-carga', icono: 'file-up', titulo: 'Sube el Excel de casos',
    texto: 'Arrástralo aquí. El código del requerimiento (R100) se toma del nombre del archivo.',
  },
  {
    selector: '[data-paso="2"]', icono: 'file-spreadsheet', titulo: 'Revisa las columnas',
    texto: 'Confirmas qué columna es el ID, el nombre, los pasos y el resultado esperado. Normalmente ya viene bien.',
  },
  {
    selector: '[data-paso="3"]', icono: 'pencil', titulo: 'Escribe y ejecuta las pruebas',
    texto: 'Desde cada caso, en palabras o en Dado / Cuando / Entonces con colores, y ejecútalas viendo cada paso en vivo. Lo que falte automatizar lo hace Claude.',
  },
  {
    selector: '[data-paso="4"]', icono: 'file-text', titulo: 'Documentación',
    texto: 'Descarga la evidencia en PDF, Word, Excel o HTML, con el formato de Runly o con el tuyo. Allure queda por defecto.',
  },
  {
    selector: '#menu-boton', icono: 'settings', titulo: 'Ajustes',
    texto: 'Tema y color, asistente, ejecutar sin ventana y este recorrido. La conexión (VPN) y la documentación están en la barra.',
  },
];

const CLAVE = 'recorridoVisto';
let indice = 0;
let objetivo = null;
let origen = null;

export function recorridoVisto() {
  return localStorage.getItem(CLAVE) === 'true';
}

function popover() {
  let elemento = document.getElementById('recorrido');
  if (elemento) return elemento;
  elemento = document.createElement('div');
  elemento.id = 'recorrido';
  elemento.className = 'recorrido';
  elemento.setAttribute('popover', 'manual');
  elemento.setAttribute('role', 'dialog');
  elemento.setAttribute('aria-labelledby', 'recorrido-titulo');
  document.body.append(elemento);
  elemento.addEventListener('click', (evento) => {
    const accion = evento.target.closest('[data-recorrido]')?.dataset.recorrido;
    if (accion === 'siguiente') mostrar(indice + 1);
    else if (accion === 'anterior') mostrar(indice - 1);
    else if (accion === 'cerrar') cerrarRecorrido();
  });
  elemento.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') cerrarRecorrido();
    else if (evento.key === 'ArrowRight' && indice < PASOS.length - 1) mostrar(indice + 1);
    else if (evento.key === 'ArrowLeft' && indice > 0) mostrar(indice - 1);
  });
  return elemento;
}

function soltarObjetivo() {
  if (!objetivo) return;
  objetivo.style.removeProperty('anchor-name');
  objetivo.classList.remove('objetivo-recorrido');
  objetivo = null;
}

function mostrar(nuevoIndice) {
  if (nuevoIndice >= PASOS.length) return cerrarRecorrido();
  indice = Math.max(0, nuevoIndice);
  const paso = PASOS[indice];
  const elemento = popover();
  soltarObjetivo();
  objetivo = document.querySelector(paso.selector);
  objetivo?.style.setProperty('anchor-name', '--objetivo-recorrido');
  objetivo?.classList.add('objetivo-recorrido');
  const ultimo = indice === PASOS.length - 1;
  elemento.innerHTML = `<div class="recorrido-cabeza"><span class="recorrido-icono">${icono(paso.icono)}</span>
      <span class="texto-suave">${indice + 1} de ${PASOS.length}</span>
      <button type="button" class="boton-icono" data-recorrido="cerrar" aria-label="Cerrar el recorrido">${icono('x')}</button></div>
    <h2 id="recorrido-titulo">${esc(paso.titulo)}</h2>
    <p>${esc(paso.texto)}</p>
    <div class="recorrido-puntos" aria-hidden="true">${PASOS.map((_, numero) => `<span class="${numero === indice ? 'actual' : numero < indice ? 'hecho' : ''}"></span>`).join('')}</div>
    <div class="recorrido-acciones">
      ${indice > 0 ? '<button type="button" class="boton boton-fantasma" data-recorrido="anterior">Anterior</button>' : '<span></span>'}
      <button type="button" class="boton boton-primario" data-recorrido="siguiente">${ultimo ? `${icono('check')}Empezar` : 'Siguiente'}</button>
    </div>`;
  pintarIconos(elemento);
  elemento.classList.remove('recorrido-cambia');
  void elemento.offsetWidth;
  elemento.classList.add('recorrido-cambia');
  if (!elemento.matches(':popover-open')) elemento.showPopover();
  elemento.querySelector('[data-recorrido="siguiente"]').focus();
}

export function iniciarRecorrido() {
  origen = document.activeElement;
  mostrar(0);
}

export function cerrarRecorrido() {
  localStorage.setItem(CLAVE, 'true');
  soltarObjetivo();
  const elemento = document.getElementById('recorrido');
  if (elemento?.matches(':popover-open')) elemento.hidePopover();
  document.dispatchEvent(new CustomEvent('recorrido-cerrado'));
  if (origen instanceof HTMLElement && origen.isConnected) origen.focus();
}
