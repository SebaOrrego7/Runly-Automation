import { api, esc, fechaCorta, spinner } from './api.js';
import { elegirAsistente, modoAsistente, usarManualPorDefecto } from './asistente.js';
import { cargarIconos, icono, pintarIconos } from './iconos.js';
import { conectarEventos } from './vivo.js';
import { marcarPaso, ultimoRequerimiento } from './pasos.js';
import { iniciarRecorrido } from './recorrido.js';
import { iniciarTema } from './tema.js';
import { vistaAutomatizar } from './vistas/automatizar.js';
import { vistaCasos } from './vistas/casos.js';
import { vistaEditor } from './vistas/editor.js';
import { vistaEvidencias } from './vistas/evidencias.js';
import { vistaInicio } from './vistas/inicio.js';

const vista = document.getElementById('vista');
let limpiarVista = null;

function leerRuta() {
  const [camino, consulta = ''] = location.hash.replace(/^#/, '').split('?');
  return { partes: camino.split('/').filter(Boolean).map(decodeURIComponent), parametros: new URLSearchParams(consulta) };
}

async function navegar() {
  limpiarVista?.();
  limpiarVista = null;
  const { partes, parametros } = leerRuta();
  const paso = partes[0] === 'automatizar' ? 3 : partes[0] === 'req' && partes[1] ? 3 : partes[0] === 'evidencias' ? 4 : 1;
  if (partes[0] === 'req' && partes[1]) localStorage.setItem('ultimoRequerimiento', partes[1]);
  marcarPaso(paso);
  const enlaceEvidencias = document.getElementById('enlace-evidencias');
  if (partes[0] === 'evidencias') enlaceEvidencias.setAttribute('aria-current', 'page');
  else enlaceEvidencias.removeAttribute('aria-current');
  vista.innerHTML = `<div class="carga-centrada carga-vista">${spinner('grande')}</div>`;
  vista.classList.remove('vista-entra');
  void vista.offsetWidth;
  vista.classList.add('vista-entra');
  try {
    if (partes[0] === 'req' && partes[1]) {
      limpiarVista = partes[2] === 'editor'
        ? await vistaEditor(vista, partes[1], parametros)
        : await vistaCasos(vista, partes[1], parametros);
    } else if (partes[0] === 'automatizar' && partes[1]) {
      limpiarVista = await vistaAutomatizar(vista, partes[1]);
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
    vista.innerHTML = `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudo abrir esta pantalla</strong><p>${esc(error.message)}</p><a class="boton" href="#/">Volver al inicio</a></div></div>`;
  }
  pintarIconos(vista);
}

function pintarConexion(estado) {
  const caja = document.getElementById('conexion-barra');
  if (estado?.revisando) {
    caja.className = 'conexion-barra';
    caja.disabled = true;
    caja.innerHTML = `${spinner('chico')}Revisando…`;
    return;
  }
  caja.disabled = false;
  const ok = estado?.ok;
  caja.className = `conexion-barra ${estado ? (ok ? 'conexion-ok' : 'conexion-falla') : ''}`;
  const titulo = !estado ? 'Revisar conexión' : ok ? 'Conectado' : 'Sin conexión';
  caja.title = estado
    ? `${ok ? 'Revisada' : estado.mensaje ?? 'Revisa la VPN y la URL'} · ${fechaCorta(estado.fecha)}. Clic para revisar otra vez.`
    : 'Confirma que el sistema abre (VPN y URL) antes de ejecutar.';
  caja.innerHTML = `<span class="punto"></span>${titulo}`;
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
    location.hash = evento.key === 'e' ? '#/evidencias' : '#/';
  }
});
window.addEventListener('hashchange', navegar);
await navegar();
