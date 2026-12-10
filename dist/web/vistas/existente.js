import { api, avisar, conCarga, esc, fechaCorta, rutaArchivo } from '../api.js';
import { conClaude, elegirAsistente } from '../asistente.js';
import { activarDocumentos, botonDocumentos } from '../documentos.js';
import { elegirCasos } from '../elegirCasos.js';
import { icono, pintarIconos } from '../iconos.js';

const ESTADOS = {
  'pasó': ['circle-check', 'ok', 'Pasó'],
  'falló': ['circle-x', 'falla', 'Falló'],
  'sin escenario': ['circle-dashed', 'neutro', 'Por automatizar'],
};

function aspecto(caso) {
  return caso.estado === 'sin escenario' && caso.archivos?.length ? ['pencil', 'pendiente', 'Lista para ejecutar'] : ESTADOS[caso.estado] ?? ESTADOS['sin escenario'];
}

function filaCaso(caso, elegido) {
  const [, clase, texto] = aspecto(caso);
  return `<li><button type="button" class="fila-moderna" data-caso="${esc(caso.id)}" aria-pressed="${caso.id === elegido}" title="${esc(caso.nombre)}">
    <span class="punto-estado ${clase}" role="img" aria-label="${texto}"></span>
    <span class="codigo-caso">${esc(caso.id)}</span>
    <span class="nombre-caso">${esc(caso.nombre || 'Sin nombre')}</span>
  </button></li>`;
}

function ultimaEjecucion(caso) {
  if (!['pasó', 'falló'].includes(caso.estado)) return '';
  const paso = caso.estado === 'pasó';
  return `<div class="resultado ${paso ? 'resultado-ok' : 'resultado-falla'}">
    <strong>${icono(paso ? 'circle-check' : 'circle-x')}${paso ? 'Pasó' : esc(caso.motivo || 'Falló')}</strong>
    ${caso.captura ? `<button type="button" class="miniatura" data-captura="${rutaArchivo(caso.captura)}" data-titulo="${esc(caso.id)}"><img src="${rutaArchivo(caso.captura)}?${encodeURIComponent(caso.fecha ?? '')}" alt="Pantalla al fallar"></button>` : ''}
    <div class="barra">${caso.reporte ? `<a class="boton" href="${rutaArchivo(caso.reporte)}" target="_blank" rel="noopener">${icono('external-link')}Reporte</a>` : ''}
      ${(caso.pdfs ?? []).map((pdf) => `<a class="boton" href="${rutaArchivo(pdf)}" target="_blank" rel="noopener">${icono('file-text')}PDF</a>`).join('')}</div>
  </div>`;
}

function pasosDe(caso) {
  const pasos = String(caso.pasos ?? '').split('\n').map((linea) => linea.replace(/^\s*\d+[.)-]?\s*/, '').trim()).filter(Boolean);
  return pasos.length ? `<ol class="linea-pasos">${pasos.map((paso) => `<li>${esc(paso)}</li>`).join('')}</ol>` : '';
}

function detalle(caso, requerimiento, corriendo) {
  const conPrueba = Boolean(caso.archivos?.length);
  const [nombreIcono, clase, texto] = aspecto(caso);
  return `<div class="etiquetas-caso"><span class="codigo-caso">${esc(caso.id)}</span><span class="pastilla ${clase}">${icono(nombreIcono)}${corriendo === caso.id ? 'Ejecutando…' : texto}</span></div>
    <h2>${esc(caso.nombre || 'Sin nombre')}</h2>
    <div class="barra">
      ${conPrueba ? `<button class="boton boton-primario boton-grande" type="button" id="correr" ${corriendo ? 'disabled' : ''}>${icono('play')}Ejecutar</button>` : ''}
      <button class="boton ${conPrueba ? '' : 'boton-primario boton-grande'}" type="button" id="con-claude">${icono('sparkles')}Claude</button>
      <a class="boton ${conPrueba ? '' : 'boton-grande'}" href="#/armar/${encodeURIComponent(requerimiento)}/${encodeURIComponent(caso.id)}">${icono('pencil')}A mano</a>
      ${corriendo ? `<button class="boton boton-peligro" type="button" id="detener">${icono('square')}Detener</button>` : ''}
    </div>
    ${ultimaEjecucion(caso)}
    <details class="pista" ${caso.pista ? 'open' : ''}><summary>${icono('circle-help')}Dar una pista a Claude</summary>
      <textarea id="pista" rows="3" maxlength="1000" aria-label="Pista para Claude" placeholder="Ej.: el botón Descargar está en la pestaña Cartola">${esc(caso.pista ?? '')}</textarea>
      <small>Se guarda sola. Claude la usa al automatizar este caso.</small>
    </details>
    ${pasosDe(caso)}
    ${caso.esperado?.trim() ? `<p class="esperado">${icono('circle-check')}<span>${esc(caso.esperado)}</span></p>` : '<p class="esperado sin">Sin resultado esperado</p>'}
    ${conPrueba ? `<details class="archivos-caso"><summary>Archivos (${caso.archivos.length})</summary>${caso.archivos.map((archivo) => `<code>${esc(archivo)}</code>`).join('')}</details>` : ''}`;
}

export async function vistaExistente(contenedor, requerimiento, parametros = new URLSearchParams()) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`;
  let [{ casos, titulo }, { automatizacion }] = await Promise.all([api('GET', ruta), api('GET', '/api/automatizacion')]);
  const enCurso = automatizacion?.enCurso && automatizacion.requerimiento === requerimiento;
  const pendientes = casos.filter((caso) => caso.estado !== 'pasó').length;
  let elegido = (casos.find((caso) => caso.id === parametros.get('caso')) ?? casos.find((caso) => caso.estado === 'falló') ?? casos.find((caso) => caso.estado !== 'pasó') ?? casos[0])?.id;
  let corriendo = '';
  let activo = true;
  const esperando = enCurso && automatizacion.casos.some((caso) => caso.estado === 'esperando');
  contenedor.innerHTML = `<header class="cabecera-casos">
      <a class="boton-icono boton-control" href="#/" aria-label="Volver" title="Volver">${icono('arrow-left')}</a>
      <div class="titulo-casos"><h1>${esc(titulo || requerimiento)}</h1><div class="medidor" id="medidor"></div></div>
      <div class="barra">
        ${botonDocumentos()}
        <button class="boton" type="button" id="informe">${icono('file-text')}Informe</button>
        ${!enCurso && pendientes ? `<button class="boton boton-primario" type="button" id="automatizar-pendientes">${icono('sparkles')}Automatizar ${pendientes}</button>` : ''}
      </div>
    </header>
    ${enCurso ? `<a class="aviso-claude ${esperando ? 'espera' : ''}" href="#/automatizar/${encodeURIComponent(requerimiento)}">
      <span class="aviso-claude-icono">${icono(esperando ? 'circle-help' : 'sparkles')}</span>
      <strong>${esperando ? 'Claude necesita tu respuesta' : 'Claude está trabajando'}</strong>
      <span class="boton boton-primario">${esperando ? 'Responder' : 'Ver en vivo'}${icono('arrow-right')}</span>
    </a>` : ''}
    <div class="tres">
      <ul class="casos-existentes" id="lista-casos" aria-label="Casos"></ul>
      <aside class="panel panel-detalle" id="detalle" aria-label="Caso elegido" aria-live="polite"></aside>
    </div>`;
  contenedor.querySelector('#informe').addEventListener('click', async (evento) => {
    try {
      const { ruta: informe } = await conCarga(evento.currentTarget, 'Armando…', () => api('POST', `/api/informe/${encodeURIComponent(requerimiento)}`, {}));
      const enlace = document.createElement('a');
      enlace.href = rutaArchivo(informe);
      enlace.download = `informe-${requerimiento}.html`;
      enlace.click();
      avisar(`Descargado. También quedó en ${informe}`, 'ok');
    } catch (error) {
      avisar(error.message, 'falla');
    }
    pintarIconos(contenedor);
  });
  const automatizar = async (boton, solo) => {
    if (!conClaude()) await elegirAsistente();
    if (!conClaude()) return avisar('Sin Claude, usa "Armar a mano" en cada caso.', 'info');
    const elegidos = await elegirCasos(solo ? casos.filter((caso) => caso.id === solo) : casos.filter((caso) => caso.estado !== 'pasó'), automatizacion);
    if (!elegidos) return;
    try {
      await conCarga(boton, 'Preparando a Claude…', () => api('POST', '/api/automatizacion', { requerimiento, casos: elegidos }));
      location.hash = `#/automatizar/${encodeURIComponent(requerimiento)}`;
    } catch (error) {
      avisar(error.message, 'falla');
    }
  };
  function pintar() {
    const caso = casos.find((item) => item.id === elegido);
    const pasaron = casos.filter((item) => item.estado === 'pasó').length;
    const fallaron = casos.filter((item) => item.estado === 'falló').length;
    contenedor.querySelector('#medidor').innerHTML = `<span class="medidor-barra" aria-hidden="true"><i class="ok" style="inline-size:${(pasaron / casos.length) * 100}%"></i><i class="falla" style="inline-size:${(fallaron / casos.length) * 100}%"></i></span><span>${pasaron}/${casos.length}</span>`;
    contenedor.querySelector('#lista-casos').innerHTML = casos.map((item) => filaCaso(item, elegido)).join('');
    contenedor.querySelector('#detalle').innerHTML = caso ? detalle(caso, requerimiento, corriendo) : '<p>Este plan no tiene casos.</p>';
    pintarIconos(contenedor);
  }

  async function correr() {
    const id = elegido;
    corriendo = id;
    pintar();
    try {
      const fin = await api('POST', '/api/ayudante/correr', { requerimiento, id });
      if (!activo) return;
      avisar(`${id}: ${fin.paso ? 'pasó' : 'falló'}`, fin.paso ? 'ok' : 'falla');
      ({ casos } = await api('GET', ruta));
    } catch (error) {
      if (activo) avisar(error.message, 'falla');
    }
    if (!activo) return;
    corriendo = '';
    pintar();
  }

  contenedor.querySelector('#lista-casos').addEventListener('click', (evento) => {
    const fila = evento.target.closest('[data-caso]');
    if (!fila) return;
    elegido = fila.dataset.caso;
    history.replaceState(null, '', `#/req/${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(elegido)}`);
    pintar();
    contenedor.querySelector(`[data-caso="${CSS.escape(elegido)}"]`).focus();
  });
  contenedor.querySelector('#detalle').addEventListener('click', (evento) => {
    const boton = evento.target.closest('button');
    if (boton?.id === 'correr') void correr();
    else if (boton?.id === 'detener') api('POST', '/api/ayudante/detener', {});
    else if (boton?.id === 'con-claude') void automatizar(boton, elegido);
  });
  contenedor.querySelector('#detalle').addEventListener('input', (evento) => {
    const caso = casos.find((item) => item.id === elegido);
    if (evento.target.id === 'pista' && caso) caso.pista = evento.target.value;
  });
  contenedor.querySelector('#detalle').addEventListener('change', async (evento) => {
    if (evento.target.id !== 'pista') return;
    try {
      await api('PUT', `/api/requerimientos/${encodeURIComponent(requerimiento)}/pista`, { id: elegido, texto: evento.target.value });
    } catch (error) {
      avisar(error.message, 'falla');
    }
  });
  contenedor.querySelector('#automatizar-pendientes')?.addEventListener('click', (evento) => automatizar(evento.currentTarget));
  pintar();
  activarDocumentos(contenedor, requerimiento);
  const botonAutomatizar = contenedor.querySelector('#automatizar-pendientes');
  if (parametros.get('elegir') && botonAutomatizar) {
    history.replaceState(null, '', `#/req/${encodeURIComponent(requerimiento)}`);
    void automatizar(botonAutomatizar);
  }
  return () => {
    activo = false;
  };
}
