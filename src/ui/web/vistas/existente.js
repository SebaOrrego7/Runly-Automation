import { borrarAMedias, botonBorrar, buscarAMedias } from '../aMedias.js';
import { api, avisar, conCarga, esc, rutaArchivo } from '../api.js';
import { conClaude, elegirAsistente } from '../asistente.js';
import { elegirCasos } from '../elegirCasos.js';
import { icono, pintarIconos } from '../iconos.js';
import { esExistente } from '../proyecto.js';
import { escuchar } from '../vivo.js';

const ESTADOS = {
  'pasó': ['circle-check', 'ok', 'Pasó'],
  'falló': ['circle-x', 'falla', 'Falló'],
  'sin escenario': ['circle-dashed', 'neutro', 'Por automatizar'],
  'falta automatizar': ['pencil', 'pendiente', 'Falta automatizar'],
  'sin ejecutar': ['circle', 'neutro', 'Sin ejecutar'],
  'no automatizable': ['ban', 'neutro', 'No automatizable'],
  'defecto conocido': ['bug', 'pendiente', 'Defecto conocido'],
};

const archivosDe = (caso) => (caso.archivos?.length ? caso.archivos : (caso.escenarios ?? []).map((escenario) => `src/features/${escenario.rutaFeature}`));

export function etiquetasDe(caso, requerimiento) {
  const delRequerimiento = caso.escenarios.every((escenario) => escenario.tags?.includes(`@${requerimiento}`));
  return `@${caso.id}${delRequerimiento ? ` and @${requerimiento}` : ''}`;
}

function aspecto(caso) {
  return caso.estado === 'sin escenario' && caso.archivos?.length ? ['pencil', 'pendiente', 'Lista para ejecutar'] : ESTADOS[caso.estado] ?? ESTADOS['sin escenario'];
}

const EN_VIVO = {
  escribiendo: ['trabajando', 'Escribiendo'],
  ejecutando: ['trabajando', 'Probando'],
  corrigiendo: ['trabajando', 'Corrigiendo'],
  esperando: ['pendiente', 'Responder'],
  pendiente: ['neutro', 'En espera'],
};

function filaCaso(caso, elegido, vivo, aMedias) {
  const [clase, texto] = EN_VIVO[vivo] ?? aspecto(caso).slice(1);
  return `<li><button type="button" class="fila-moderna" data-caso="${esc(caso.id)}" aria-pressed="${caso.id === elegido}" title="${esc(caso.nombre)}">
    <span class="punto-estado ${clase}" role="img" aria-label="${texto}"></span>
    <span class="codigo-caso">${esc(caso.id)}</span>
    <span class="nombre-caso">${esc(caso.nombre || 'Sin nombre')}</span>
    ${EN_VIVO[vivo] ? `<span class="estado-fila">${texto}</span>` : ''}
  </button>${aMedias ? botonBorrar(caso.id) : ''}</li>`;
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

function detalle(caso, requerimiento, corriendo, ocupado, motivo) {
  const archivos = archivosDe(caso);
  const conPrueba = Boolean(archivos.length);
  const [nombreIcono, clase, texto] = aspecto(caso);
  const enlaceReq = encodeURIComponent(requerimiento);
  const aMano = esExistente()
    ? `#/armar/${enlaceReq}/${encodeURIComponent(caso.id)}`
    : `#/req/${enlaceReq}/editor?${conPrueba ? `ruta=${encodeURIComponent(archivos[0])}` : `caso=${encodeURIComponent(caso.id)}`}`;
  const arreglo = !esExistente() && conClaude() && caso.estado === 'falló' && !ocupado && !corriendo;
  return `<div class="etiquetas-caso"><span class="codigo-caso">${esc(caso.id)}</span><span class="pastilla ${clase}">${icono(nombreIcono)}${corriendo === caso.id ? 'Ejecutando…' : texto}</span></div>
    <h2>${esc(caso.nombre || 'Sin nombre')}</h2>
    <div class="barra">
      ${conPrueba ? `<button class="boton boton-primario boton-grande" type="button" id="correr" ${corriendo ? 'disabled' : ''}>${icono('play')}Ejecutar</button>` : ''}
      <button class="boton ${conPrueba ? '' : 'boton-primario boton-grande'}" type="button" id="con-claude" ${ocupado ? 'disabled title="Claude está trabajando"' : ''}>${icono('sparkles')}Claude</button>
      <a class="boton ${conPrueba ? '' : 'boton-grande'}" href="${aMano}">${icono('pencil')}${esExistente() ? 'A mano' : 'Editar'}</a>
      ${corriendo ? `<button class="boton boton-peligro" type="button" id="detener">${icono('square')}Detener</button>` : ''}
    </div>
    ${motivo ? `<div class="resultado resultado-falla"><strong>${icono('circle-x')}${esc(motivo)}</strong></div>` : ''}
    ${ultimaEjecucion(caso)}
    ${arreglo ? `<form class="chat-arreglo" id="arreglo-caso">
      <label for="texto-arreglo">${icono('sparkles')}Dile a Claude cómo arreglarlo</label>
      <textarea id="texto-arreglo" name="texto" rows="2" maxlength="1000" required placeholder="Ej.: el botón está en otra pestaña"></textarea>
      <button class="boton boton-primario" type="submit">${icono('send')}Arreglar</button>
    </form>` : ''}
    <details class="pista" ${caso.pista ? 'open' : ''}><summary>${icono('circle-help')}Dar una pista a Claude</summary>
      <textarea id="pista" rows="3" maxlength="1000" aria-label="Pista para Claude" placeholder="Ej.: el botón Descargar está en la pestaña Cartola">${esc(caso.pista ?? '')}</textarea>
      <small>Se guarda sola. Claude la usa al automatizar este caso.</small>
    </details>
    ${pasosDe(caso)}
    ${caso.esperado?.trim() ? `<p class="esperado">${icono('circle-check')}<span>${esc(caso.esperado)}</span></p>` : '<p class="esperado sin">Sin resultado esperado</p>'}
    ${conPrueba ? `<details class="archivos-caso"><summary>Archivos (${archivos.length})</summary>${archivos.map((archivo) => `<code>${esc(archivo)}</code>`).join('')}</details>` : ''}`;
}

export async function crearPlan(requerimiento, parametros) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`;
  let { casos, titulo, modulos } = await api('GET', ruta);
  const base = esExistente() ? '#/req/' : '#/automatizar/';
  let elegido = (casos.find((caso) => caso.id === parametros.get('caso')) ?? casos.find((caso) => caso.estado === 'falló') ?? casos.find((caso) => caso.estado !== 'pasó') ?? casos[0])?.id;
  let siguiendo = !parametros.get('caso');
  let pestana = 'caso';
  let veniaEnCurso = false;
  let corriendo = '';
  let activo = true;
  let seccion = null;
  let enlace = null;
  let firmaDetalle = '';
  let firmaEstados = '';
  let aMedias = {};
  let dejarDeEscuchar = null;

  async function revisarMedias() {
    aMedias = await buscarAMedias(requerimiento, casos.filter((caso) => caso.estado !== 'pasó').map((caso) => caso.id)).catch(() => ({}));
  }

  const enCorrida = (id) => enlace.estado().casos.find((caso) => caso.id === id);
  const ocupado = () => Boolean(enlace.estado().enCurso);
  const actual = () => enlace.estado().casos.find((caso) => ['escribiendo', 'ejecutando', 'corrigiendo'].includes(caso.estado))
    ?? enlace.estado().casos.find((caso) => caso.estado === 'esperando');

  async function recargar() {
    try {
      ({ casos, modulos } = await api('GET', ruta));
      await revisarMedias();
    } catch (error) {
      if (activo) avisar(error.message, 'falla');
    }
    if (activo) pintar();
  }

  async function automatizar(boton, solo) {
    if (!conClaude()) await elegirAsistente();
    if (!conClaude()) return avisar('Sin Claude, usa "A mano" en cada caso.', 'info');
    const elegidos = await elegirCasos(solo ? casos.filter((caso) => caso.id === solo) : casos.filter((caso) => caso.estado !== 'pasó'), enlace.estado().casos.length ? enlace.estado() : null);
    if (!elegidos) return;
    siguiendo = true;
    try {
      await conCarga(boton, 'Preparando a Claude…', () => enlace.empezar(elegidos));
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  async function correr() {
    const id = elegido;
    corriendo = id;
    siguiendo = false;
    pintar();
    if (!esExistente()) return correrPrueba(id);
    try {
      const fin = await api('POST', '/api/ayudante/correr', { requerimiento, id });
      if (!activo) return;
      avisar(`${id}: ${fin.paso ? 'pasó' : 'falló'}`, fin.paso ? 'ok' : 'falla');
    } catch (error) {
      if (activo) avisar(error.message, 'falla');
    }
    if (!activo) return;
    corriendo = '';
    await recargar();
  }

  async function correrPrueba(id) {
    try {
      await api('POST', '/api/ejecutar', { tags: etiquetasDe(casos.find((caso) => caso.id === id), requerimiento), headless: localStorage.getItem('sinVentana') === 'true' });
      avisar(`Ejecutando ${id}`, 'info');
    } catch (error) {
      corriendo = '';
      if (!activo) return;
      avisar(error.message, 'falla');
      pintar();
    }
  }

  async function arreglar(boton, texto) {
    try {
      await conCarga(boton, 'Preparando a Claude…', () => enlace.empezar([elegido], { modulo: modulos[0] ?? 'general', arreglo: texto }));
      siguiendo = true;
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  function pintar() {
    const automatizacion = enlace.estado();
    const enCurso = ocupado();
    if (enCurso && !veniaEnCurso) {
      pestana = 'vivo';
      siguiendo = true;
    }
    veniaEnCurso = enCurso;
    const hayCorrida = automatizacion.casos.length > 0;
    if (!hayCorrida) pestana = 'caso';
    const trabajando = enCurso ? actual() : null;
    if (siguiendo && trabajando) elegido = trabajando.id;
    const estados = automatizacion.casos.map((caso) => `${caso.id}:${caso.estado}`).join();
    if (estados !== firmaEstados) {
      const primera = !firmaEstados;
      firmaEstados = estados;
      if (!primera) void recargar();
    }
    const caso = casos.find((item) => item.id === elegido);
    const corrida = enCorrida(elegido);
    const vivo = pestana === 'vivo';
    const pestanas = seccion.querySelector('#pestanas-plan');
    pestanas.hidden = !hayCorrida;
    pestanas.innerHTML = [['vivo', 'globe', enCurso ? 'En vivo' : 'Última corrida'], ['caso', 'file-text', `Caso ${elegido ?? ''}`]]
      .map(([id, dibujo, nombre]) => `<button type="button" role="tab" data-pestana="${id}" aria-selected="${pestana === id}">${icono(dibujo)}${esc(nombre)}</button>`).join('');
    const pasaron = casos.filter((item) => item.estado === 'pasó').length;
    const fallaron = casos.filter((item) => item.estado === 'falló').length;
    const pendientes = casos.length - pasaron;

    seccion.querySelector('#titulo-auto').textContent = titulo || requerimiento;
    seccion.querySelector('#contador').textContent = `${pasaron}/${casos.length}`;
    seccion.querySelector('#barra-auto').innerHTML = `<span class="ok" style="inline-size:${(pasaron / casos.length) * 100}%"></span><span class="falla" style="inline-size:${(fallaron / casos.length) * 100}%"></span>`;

    const lista = seccion.querySelector('#lista-casos');
    const enfocado = lista.contains(document.activeElement) ? document.activeElement.dataset.caso : '';
    lista.innerHTML = casos.map((item) => filaCaso(item, elegido, enCurso ? enCorrida(item.id)?.estado : '', !enCurso && !corriendo && item.estado !== 'pasó' && aMedias[item.id])).join('');
    if (enfocado) lista.querySelector(`[data-caso="${CSS.escape(enfocado)}"]`)?.focus();

    const lanzar = seccion.querySelector('#automatizar-pendientes');
    lanzar.hidden = enCurso || !pendientes;
    if (!lanzar.disabled) lanzar.innerHTML = `Automatizar ${pendientes}`;

    const panel = seccion.querySelector('#detalle-plan');
    const motivo = !enCurso && corrida?.estado === 'fallo' ? corrida.motivo ?? '' : '';
    const firma = JSON.stringify([caso, corriendo, enCurso, vivo, motivo]);
    panel.hidden = Boolean(vivo);
    if (firma !== firmaDetalle && !(panel.contains(document.activeElement) && document.activeElement.id === 'pista')) {
      firmaDetalle = firma;
      panel.innerHTML = caso ? detalle(caso, requerimiento, corriendo, enCurso, motivo) : '<p>Este plan no tiene casos.</p>';
    }
    seccion.querySelector('.zona-navegador').hidden = !vivo;
    seccion.querySelector('.zona-codigo').hidden = !vivo || (!enCurso && !enlace.hayCodigo());
    seccion.querySelector('.consumo-auto').hidden = !enCurso && !automatizacion.tokens;
    seccion.querySelector('.panel-archivos').hidden = !automatizacion.archivos?.length;
    seccion.querySelector('.bitacora-auto').hidden = !automatizacion.casos.length;
    pintarIconos(seccion);
  }

  function montar(nuevaSeccion, nuevoEnlace) {
    seccion = nuevaSeccion;
    enlace = nuevoEnlace;
    seccion.classList.add('plan');
    const principal = seccion.querySelector('.zona-principal');
    const detallePlan = Object.assign(document.createElement('aside'), { id: 'detalle-plan', className: 'panel panel-detalle' });
    detallePlan.setAttribute('aria-label', 'Caso elegido');
    principal.prepend(seccion.querySelector('#pausa-auto'), seccion.querySelector('#preguntas-auto'), seccion.querySelector('#resumen-auto'), detallePlan);
    detallePlan.insertAdjacentHTML('beforebegin', '<div class="pestanas pestanas-plan" id="pestanas-plan" role="tablist" aria-label="Qué ver" hidden></div>');
    seccion.querySelector('#pestanas-plan').addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-pestana]');
      if (!boton) return;
      pestana = boton.dataset.pestana;
      siguiendo = pestana === 'vivo';
      pintar();
    });
    const consumo = seccion.querySelector('.consumo-auto');
    seccion.append(consumo);
    const franja = Object.assign(document.createElement('div'), { className: 'franja-crear' });
    franja.append(seccion.querySelector('#oficina-auto'), seccion.querySelector('#controles-auto'));
    seccion.append(franja);
    seccion.querySelector('.panel-codigo .pestanas-codigo').after(seccion.querySelector('.panel-archivos'));
    consumo.insertAdjacentHTML('afterbegin', `<button type="button" class="boton-icono abrir-consumo">${icono('chevron-up')}</button>`);
    const desplegar = (abierto) => {
      consumo.classList.toggle('abierto', abierto);
      const boton = consumo.querySelector('.abrir-consumo');
      boton.setAttribute('aria-expanded', String(abierto));
      boton.setAttribute('aria-label', abierto ? 'Achicar el consumo' : 'Ver sesión y semana');
      boton.title = boton.getAttribute('aria-label');
    };
    desplegar(localStorage.getItem('runly-consumo-abierto') === 'si' || (localStorage.getItem('runly-consumo-abierto') !== 'no' && innerHeight >= 860));
    consumo.querySelector('.abrir-consumo').addEventListener('click', () => {
      const abierto = !consumo.classList.contains('abierto');
      localStorage.setItem('runly-consumo-abierto', abierto ? 'si' : 'no');
      desplegar(abierto);
    });
    seccion.querySelector('#cola-casos').outerHTML = '<ul class="casos-existentes" id="lista-casos" aria-label="Casos"></ul>';
    seccion.querySelector('.bitacora-auto').open = false;
    const listaPlan = Object.assign(document.createElement('div'), { className: 'lista-plan' });
    seccion.querySelector('#lista-casos').before(listaPlan);
    listaPlan.append(seccion.querySelector('#lista-casos'), seccion.querySelector('.bitacora-auto'));
    listaPlan.insertAdjacentHTML('afterend', `<div class="barra" id="acciones-plan">
      <button class="boton boton-primario" type="button" id="automatizar-pendientes"></button>
      <a class="boton" href="/api/requerimientos/${encodeURIComponent(requerimiento)}/resultados.csv" download>${icono('download')}Resultados</a>
    </div>`);

    seccion.querySelector('#lista-casos').addEventListener('click', async (evento) => {
      const basura = evento.target.closest('[data-borrar-medias]');
      if (basura) {
        try {
          if (await borrarAMedias(requerimiento, basura.dataset.borrarMedias)) await recargar();
        } catch (error) {
          avisar(error.message, 'falla');
        }
        return;
      }
      const fila = evento.target.closest('[data-caso]');
      if (!fila) return;
      elegido = fila.dataset.caso;
      siguiendo = actual()?.id === elegido;
      pestana = ocupado() && siguiendo ? 'vivo' : 'caso';
      history.replaceState(null, '', `${base}${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(elegido)}`);
      pintar();
    });
    detallePlan.addEventListener('click', (evento) => {
      const boton = evento.target.closest('button');
      if (boton?.id === 'correr') void correr();
      else if (boton?.id === 'detener') api('POST', esExistente() ? '/api/ayudante/detener' : '/api/detener', {});
      else if (boton?.id === 'con-claude') void automatizar(boton, elegido);
    });
    detallePlan.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const texto = evento.target.elements.texto.value.trim();
      if (texto) void arreglar(evento.target.querySelector('[type="submit"]'), texto);
    });
    detallePlan.addEventListener('input', (evento) => {
      const caso = casos.find((item) => item.id === elegido);
      if (evento.target.id === 'pista' && caso) caso.pista = evento.target.value;
    });
    detallePlan.addEventListener('change', async (evento) => {
      if (evento.target.id !== 'pista') return;
      try {
        await api('PUT', `/api/requerimientos/${encodeURIComponent(requerimiento)}/pista`, { id: elegido, texto: evento.target.value });
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
    const lanzar = seccion.querySelector('#automatizar-pendientes');
    lanzar.addEventListener('click', () => automatizar(lanzar));
    if (!esExistente()) {
      dejarDeEscuchar = escuchar((evento) => {
        if (!corriendo || evento.tipo !== 'proceso' || evento.estado !== 'fin') return;
        corriendo = '';
        void recargar();
      });
    }
    void revisarMedias().then(() => activo && pintar());
  }

  return {
    montar,
    pintar,
    recargar,
    casos: () => casos,
    alAbrir() {
      if (!parametros.get('elegir') || ocupado()) return;
      history.replaceState(null, '', `${base}${encodeURIComponent(requerimiento)}`);
      void automatizar(seccion.querySelector('#automatizar-pendientes'));
    },
    destruir() {
      activo = false;
      dejarDeEscuchar?.();
    },
  };
}
