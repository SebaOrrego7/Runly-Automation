import { iniciarAvisos } from './avisos.js';
import { api, avisar, esc, fechaCorta, spinner } from './api.js';
import { elegirAsistente, modoAsistente, usarManualPorDefecto } from './asistente.js';
import { estadoDeConexion } from './conexion.js';
import { cargarIconos, icono, pintarIconos } from './iconos.js';
import { conectarEventos } from './vivo.js';
import { marcarPaso, ultimoRequerimiento } from './pasos.js';
import { iniciarRecorrido } from './recorrido.js';
import { iniciarTema } from './tema.js';
import { iniciarTokensLateral } from './tokensLateral.js';
import { vistaAyudante } from './vistas/ayudante.js';
import { vistaAutomatizar } from './vistas/automatizar.js';
import { vistaCasos } from './vistas/casos.js';
import { vistaEditor } from './vistas/editor.js';
import { vistaEvidencias } from './vistas/evidencias.js';
import { vistaDocumentacion } from './vistas/documentacion.js';
import { vistaInicio } from './vistas/inicio.js';
import { vistaPreparar } from './vistas/preparar.js';
import { vistaProyecto } from './vistas/proyecto.js';
import { confirmar } from './confirmar.js';
import { cargarProyecto, esExistente, faltaConfigurar, proyecto } from './proyecto.js';

const vista = document.getElementById('vista');
let limpiarVista = null;

function leerRuta() {
  const [camino, consulta = ''] = location.hash.replace(/^#/, '').split('?');
  return { partes: camino.split('/').filter(Boolean).map(decodeURIComponent), parametros: new URLSearchParams(consulta) };
}

let rutaActual = '';
let preguntando = false;

async function navegar() {
  if (preguntando) return;
  if (limpiarVista?.puedeSalir && location.hash !== rutaActual) {
    preguntando = true;
    const destino = location.hash;
    const salir = await limpiarVista.puedeSalir();
    preguntando = false;
    if (!salir) {
      history.pushState(null, '', rutaActual);
      return;
    }
    history.replaceState(null, '', destino);
  }
  rutaActual = location.hash;
  limpiarVista?.();
  limpiarVista = null;
  const { partes, parametros } = leerRuta();
  if (partes[0] !== 'proyecto' && faltaConfigurar()) {
    location.replace('#/proyecto');
    return;
  }
  const paso = partes[0] === 'preparar' ? 2 : partes[0] === 'automatizar' || partes[0] === 'armar' || partes[2] === 'editor' ? 3 : partes[0] === 'req' && partes[1] ? (esExistente() ? 3 : 4) : partes[0] === 'evidencias' || partes[0] === 'documentacion' ? 5 : partes[0] === 'proyecto' ? 0 : 1;
  if (['req', 'preparar', 'automatizar'].includes(partes[0]) && partes[1]) localStorage.setItem('ultimoRequerimiento', partes[1]);
  marcarPaso(paso, esExistente());
  vista.innerHTML = `<div class="carga-centrada carga-vista">${spinner('grande')}</div>`;
  vista.classList.remove('vista-entra');
  void vista.offsetWidth;
  vista.classList.add('vista-entra');
  try {
    if (partes[0] === 'proyecto') {
      limpiarVista = await vistaProyecto(vista);
    } else if (esExistente() && partes[0] === 'armar' && partes[2]) {
      limpiarVista = await vistaAyudante(vista, partes[1], partes[2]);
    } else if (esExistente() && partes[0] === 'req' && partes[1]) {
      limpiarVista = await vistaAutomatizar(vista, partes[1], parametros);
    } else if (partes[0] === 'preparar' && partes[1]) {
      limpiarVista = await vistaPreparar(vista, partes[1]);
    } else if (partes[0] === 'documentacion') {
      limpiarVista = await vistaDocumentacion(vista, partes[1] ?? ultimoRequerimiento());
    } else if (esExistente() && partes[0] === 'evidencias') {
      location.replace('#/documentacion');
      return;
    } else if (partes[0] === 'req' && partes[1]) {
      limpiarVista = partes[2] === 'editor'
        ? await vistaEditor(vista, partes[1], parametros)
        : await vistaCasos(vista, partes[1], parametros);
    } else if (partes[0] === 'automatizar' && partes[1]) {
      limpiarVista = await vistaAutomatizar(vista, partes[1], parametros);
    } else if (partes[0] === 'evidencias') {
      limpiarVista = await vistaEvidencias(vista);
    } else if (partes[0] === 'casos' || partes[0] === 'editor') {
      const requerimiento = ultimoRequerimiento();
      location.replace(requerimiento ? `#/req/${encodeURIComponent(requerimiento)}${partes[0] === 'editor' ? '/editor' : ''}` : '#/');
      return;
    } else {
      limpiarVista = await vistaInicio(vista, parametros);
    }
  } catch (error) {
    vista.innerHTML = `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudo abrir esta pantalla</strong><p>${esc(error.message)}</p><div class="barra"><button class="boton boton-primario" type="button" data-reintentar>Reintentar</button><a class="boton" href="#/">Volver al inicio</a></div></div></div>`;
    vista.querySelector('[data-reintentar]').addEventListener('click', () => void navegar());
  }
  pintarIconos(vista);
}

let vencimiento = null;

function pintarConexion(estado) {
  const caja = document.getElementById('conexion-barra');
  if (estado?.revisando) {
    caja.className = 'conexion-barra';
    caja.disabled = true;
    caja.innerHTML = `${spinner('chico')}Revisando…`;
    return;
  }
  caja.disabled = false;
  const { clase, titulo } = estadoDeConexion(estado);
  caja.className = `conexion-barra ${clase}`;
  caja.title = clase
    ? `${estado.ok ? 'Se abrió tu aplicativo' : estado.mensaje} · ${fechaCorta(estado.fecha).replace(/\.$/, '')}. Clic para probar otra vez.`
    : 'Abre la dirección de tu aplicativo (no solo internet): si pide VPN y no la tienes, falla.';
  caja.innerHTML = `<span class="punto"></span>${esc(titulo)}`;
  clearTimeout(vencimiento);
  if (clase) vencimiento = setTimeout(() => pintarConexion(null), 5 * 60_000);
}

async function revisarConexion() {
  pintarConexion({ revisando: true });
  try {
    const resultado = await api('GET', '/api/conexion');
    const estado = { ...resultado, fecha: new Date().toISOString() };
    sessionStorage.setItem('conexion', JSON.stringify(estado));
    pintarConexion(estado);
  } catch (error) {
    pintarConexion({ ok: false, mensaje: error.message, fecha: new Date().toISOString() });
  }
}

const visor = document.getElementById('visor');
visor.addEventListener('close', () => document.getElementById('visor-cuerpo').replaceChildren());
if (!('closedBy' in HTMLDialogElement.prototype)) {
  visor.addEventListener('click', (evento) => {
    if (evento.target !== visor) return;
    const caja = visor.getBoundingClientRect();
    const dentro = caja.top <= evento.clientY && evento.clientY <= caja.bottom && caja.left <= evento.clientX && evento.clientX <= caja.right;
    if (!dentro) visor.close();
  });
}

export function abrirCaptura(ruta, titulo) {
  const imagen = document.createElement('img');
  imagen.src = ruta;
  imagen.alt = titulo;
  document.getElementById('visor-cuerpo').replaceChildren(imagen);
  document.getElementById('visor-titulo').textContent = titulo;
  visor.showModal();
}

document.addEventListener('click', (evento) => {
  const miniatura = evento.target.closest('[data-captura]');
  if (!miniatura) return;
  evento.preventDefault();
  abrirCaptura(miniatura.dataset.captura, miniatura.dataset.titulo ?? '');
});

await cargarIconos();
pintarIconos();
iniciarTema();
const conexionGuardada = sessionStorage.getItem('conexion');
pintarConexion(conexionGuardada ? JSON.parse(conexionGuardada) : null);
conectarEventos();
document.getElementById('abrir-recorrido').addEventListener('click', () => {
  document.getElementById('menu').hidePopover();
  iniciarRecorrido();
});
const panelNavegador = document.getElementById('panel-navegador');
function pintarNavegador({ disponible, elegido, instalados }) {
  panelNavegador.hidden = !disponible;
  panelNavegador.innerHTML = `<h3>Navegador de las pruebas</h3>
    <div class="segmentado" role="group" aria-label="Navegador de las pruebas">${[['chrome', 'Chrome'], ['msedge', 'Edge']].map(([canal, nombre]) =>
      `<button type="button" data-canal="${canal}" aria-pressed="${canal === elegido}"${instalados.includes(canal) ? '' : ' disabled title="No está instalado"'}>${nombre}</button>`).join('')}</div>`;
}
panelNavegador.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-canal]');
  if (!boton) return;
  try {
    pintarNavegador(await api('PUT', '/api/navegador', { canal: boton.dataset.canal }));
    avisar(`Las pruebas se abrirán en ${boton.textContent}`);
  } catch (error) {
    avisar(error.message, 'falla');
  }
});
document.getElementById('menu-boton').addEventListener('click', () => api('GET', '/api/navegador').then(pintarNavegador, () => undefined));
const sinVentana = document.getElementById('sin-ventana');
sinVentana.checked = localStorage.getItem('sinVentana') === 'true';
sinVentana.addEventListener('change', () => localStorage.setItem('sinVentana', String(sinVentana.checked)));
document.getElementById('menu').addEventListener('click', (evento) => {
  if (evento.target.closest('a')) document.getElementById('menu').hidePopover();
});
document.getElementById('cambiar-asistente').addEventListener('click', async () => {
  document.getElementById('menu').hidePopover();
  await elegirAsistente();
  pintarModo();
  await navegar();
});

document.getElementById('cuenta-claude').addEventListener('click', async () => {
  document.getElementById('menu').hidePopover();
  await elegirAsistente({ cuenta: true });
  pintarModo();
  await navegar();
});

document.getElementById('cerrar-runly').addEventListener('click', async () => {
  document.getElementById('menu').hidePopover();
  if (!await confirmar({ titulo: '¿Cerrar Runly?', texto: 'Se apaga en este equipo. Tus planes y archivos quedan guardados.', aceptar: 'Cerrar Runly', cancelar: 'No, seguir aquí', dibujo: 'log-out', peligro: true })) return;
  try {
    await api('POST', '/api/apagar');
    document.getElementById('titulo-apagado').textContent = 'Cerraste Runly';
    document.getElementById('apagado').hidden = false;
  } catch (error) {
    avisar(error.message, 'falla');
  }
});

function pintarModo() {
  document.getElementById('modo-actual').textContent = modoAsistente() === 'claude' ? 'Con Claude' : 'Sin asistente';
}

usarManualPorDefecto();
pintarModo();
document.getElementById('conexion-barra').addEventListener('click', revisarConexion);

let ultimaG = 0;
document.addEventListener('keydown', (evento) => {
  if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (evento.key === '/') {
    const buscar = document.getElementById('buscar');
    if (buscar) {
      evento.preventDefault();
      buscar.focus();
    }
  } else if (evento.key === 'g') {
    ultimaG = Date.now();
  } else if (Date.now() - ultimaG < 1200 && (evento.key === 'e' || evento.key === 'i')) {
    ultimaG = 0;
    location.hash = evento.key === 'e' ? '#/documentacion' : '#/';
  }
});
function pintarProyecto() {
  const existente = esExistente();
  document.title = proyecto()?.nombre ? `${proyecto().nombre} · Runly` : 'Runly';
  document.getElementById('sin-ventana').closest('label').hidden = existente;
  document.querySelector('.pasos-guia [data-paso="3"] .paso-nombre').textContent = existente ? 'Automatiza' : 'Crear';
}

window.addEventListener('proyecto', pintarProyecto);
iniciarAvisos();
iniciarTokensLateral();

document.querySelector('.marca').addEventListener('click', async (evento) => {
  if (faltaConfigurar()) return;
  evento.preventDefault();
  const nuevo = await confirmar({ titulo: '¿Quieres empezar uno nuevo?', texto: 'No se borra nada: tus planes siguen en la lista del inicio.', aceptar: 'Empezar uno nuevo', cancelar: 'No, seguir aquí', dibujo: 'plus' });
  if (nuevo) location.hash = '#/proyecto';
});
window.addEventListener('hashchange', () => {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return void navegar();
  document.startViewTransition(() => navegar());
});
await cargarProyecto().then(pintarProyecto).catch((error) => console.error(error));
await navegar();
