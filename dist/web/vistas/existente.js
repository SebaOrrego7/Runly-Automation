import { borrarAMedias, botonBorrar, buscarAMedias } from '../aMedias.js';
import { api, avisar, conCarga, esc, rutaArchivo } from '../api.js';
import { conClaude, elegirAsistente } from '../asistente.js';
import { elegirCasos } from '../elegirCasos.js';
import { icono, pintarIconos } from '../iconos.js';
import { esExistente } from '../proyecto.js';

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

function filaCaso(caso, elegido, vivo, aMedias, recien) {
  const [nombreIcono, ...fijo] = aspecto(caso);
  const [clase, texto] = EN_VIVO[vivo] ?? fijo;
  return `<li><button type="button" class="fila-moderna" data-caso="${esc(caso.id)}" aria-pressed="${caso.id === elegido}" title="${esc(caso.nombre)}">
    <span class="estado-icono ${clase}${recien ? ' recien' : ''}" role="img" aria-label="${texto}" title="${texto}">${EN_VIVO[vivo] ? '<i class="punto-estado ' + clase + '"></i>' : icono(nombreIcono)}</span>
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
    : `#/req/${enlaceReq}/editor?${conPrueba ? `ruta=${encodeURIComponent(archivos[0])}&volver=${encodeURIComponent(caso.id)}` : `caso=${encodeURIComponent(caso.id)}`}`;
  return `<div class="etiquetas-caso"><span class="codigo-caso">${esc(caso.id)}</span><span class="pastilla ${clase}">${icono(nombreIcono)}${corriendo === caso.id ? 'Ejecutando…' : texto}</span></div>
    <h2>${esc(caso.nombre || 'Sin nombre')}</h2>
    <div class="barra">
      <button class="boton" type="button" id="con-claude" ${ocupado ? 'disabled title="Claude está trabajando"' : ''}>${icono('sparkles')}${['pasó', 'falló'].includes(caso.estado) ? 'Crear de nuevo' : 'Crear'}</button>
      ${conPrueba ? `<details class="menu-editar"><summary class="boton">${icono('pencil')}Editar</summary>
        <div><a class="boton" href="${aMano}">${icono('pencil')}A mano</a>
        <button class="boton" type="button" id="editar-con-claude" ${ocupado ? 'disabled title="Claude está trabajando"' : ''}>${icono('sparkles')}Con Claude</button></div></details>`
        : `<a class="boton" href="${aMano}">${icono('pencil')}A mano</a>`}
      ${esExistente() && conPrueba ? `<button class="boton" type="button" id="correr" ${corriendo ? 'disabled' : ''}>${icono('play')}Ejecutar</button>` : ''}
      ${corriendo ? `<button class="boton boton-peligro" type="button" id="detener">${icono('square')}Detener</button>` : ''}
    </div>
    ${motivo ? `<div class="resultado resultado-falla"><strong>${icono('circle-x')}${esc(motivo)}</strong></div>` : ''}
    ${esExistente() ? ultimaEjecucion(caso) : ''}
    ${caso.pista ? `<p class="texto-suave">Pista: ${esc(caso.pista)}</p>` : ''}
    <details class="pasos-del-caso"><summary>Lo que dice el Excel</summary>${pasosDe(caso)}
    ${caso.esperado?.trim() ? `<p class="esperado">${icono('circle-check')}<span>${esc(caso.esperado)}</span></p>` : '<p class="esperado sin">Sin resultado esperado</p>'}</details>`;
}

export async function crearPlan(requerimiento, parametros) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`;
  let { casos, titulo, modulos } = await api('GET', ruta);
  const base = esExistente() ? '#/req/' : '#/automatizar/';
  let elegido = (casos.find((caso) => caso.id === parametros.get('caso')) ?? casos.find((caso) => caso.estado === 'falló') ?? casos.find((caso) => caso.estado !== 'pasó') ?? casos[0])?.id;
  let siguiendo = !parametros.get('caso');
  let veniaEnCurso = false;
  let corriendo = '';
  let activo = true;
  let seccion = null;
  let enlace = null;
  let firmaDetalle = '';
  let firmaEstados = '';
  let aMedias = {};
  let editando = '';
  const vistos = new Map();
  const recienTerminados = new Map();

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

  async function arreglar(boton, texto) {
    try {
      await conCarga(boton, 'Preparando a Claude…', () => enlace.empezar([elegido], { modulo: modulos[0] ?? 'general', arreglo: texto }));
      siguiendo = true;
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  const porArreglar = (caso) => Boolean(caso) && conClaude() && (editando === caso.id || (!esExistente() && caso.estado === 'falló'));

  async function editarConClaude() {
    if (!conClaude()) await elegirAsistente();
    if (!conClaude()) return;
    editando = elegido;
    pintar();
    seccion.querySelector('.menu-editar')?.removeAttribute('open');
    seccion.querySelector('#nota-auto input').focus();
  }

  function dejarDeEditar() {
    if (!editando) return;
    editando = '';
    pintar();
  }

  function esRecien(item) {
    if (vistos.has(item.id) && vistos.get(item.id) !== item.estado && ['pasó', 'falló'].includes(item.estado)) recienTerminados.set(item.id, Date.now());
    vistos.set(item.id, item.estado);
    return Date.now() - (recienTerminados.get(item.id) ?? 0) < 600;
  }

  function pintarExcel(caso) {
    const panel = seccion.querySelector('#excel-vivo');
    const firma = caso ? `${caso.id}:${caso.pasos ?? ''}` : '';
    if (panel.dataset.caso === firma) return;
    panel.dataset.caso = firma;
    panel.innerHTML = !caso ? '' : caso.pasos?.trim() ? `<p class="titulo-excel">Lo que dice el Excel</p>${pasosDe(caso)}` : '<p class="texto-suave">Este caso no tiene pasos en el Excel.</p>';
    const debe = seccion.querySelector('#debe-verse');
    debe.hidden = !caso?.esperado?.trim();
    debe.querySelector('span').textContent = caso?.esperado ?? '';
  }

  function ver(vista) {
    if (seccion.dataset.vista === vista) return;
    seccion.dataset.vista = vista;
    const excel = seccion.querySelector('.pestana-excel');
    excel.setAttribute('aria-selected', String(vista === 'excel'));
    if (vista === 'excel') for (const pestana of seccion.querySelectorAll('.pestana-codigo:not(.pestana-excel)')) pestana.setAttribute('aria-selected', 'false');
  }

  function viajar(origen) {
    if (!origen || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return pintar();
    origen.style.viewTransitionName = 'caso-elegido';
    let destino = null;
    document.documentElement.classList.add('viajando');
    const viaje = document.startViewTransition(() => {
      origen.style.viewTransitionName = '';
      pintar();
      destino = seccion.querySelector('#detalle-plan h2');
      if (destino) destino.style.viewTransitionName = 'caso-elegido';
    });
    viaje.finished.finally(() => {
      if (destino) destino.style.viewTransitionName = '';
      document.documentElement.classList.remove('viajando');
    });
  }

  function pintarModo(caso, enCurso) {
    const modo = seccion.querySelector('#modo-chat');
    const cambiando = !enCurso && caso && editando === caso.id;
    modo.querySelector('span').textContent = enCurso ? 'Le hablas a Claude mientras trabaja.'
      : !caso ? ''
        : cambiando ? `Claude cambiará ${caso.id}.`
          : porArreglar(caso) ? `Claude arreglará ${caso.id}.`
            : `Pista: se guarda y Claude la lee al crear ${caso.id}.`;
    modo.querySelector('button').hidden = !cambiando;
  }

  async function decir(formulario) {
    const entrada = formulario.elements.texto;
    const texto = entrada.value.trim();
    const caso = casos.find((item) => item.id === elegido);
    if (!texto || !caso || formulario.dataset.enviando) return;
    formulario.dataset.enviando = 'si';
    try {
      await enviarMensaje(formulario, entrada, texto, caso);
    } finally {
      delete formulario.dataset.enviando;
    }
  }

  async function enviarMensaje(formulario, entrada, texto, caso) {
    if (porArreglar(caso)) await arreglar(formulario.querySelector('[type="submit"]'), texto);
    else {
      try {
        await api('PUT', `/api/requerimientos/${encodeURIComponent(requerimiento)}/pista`, { id: caso.id, texto });
        caso.pista = texto;
        avisar(`Guardado como pista para ${caso.id}`, 'ok');
      } catch (error) {
        avisar(error.message, 'falla');
        return;
      }
    }
    entrada.value = '';
    editando = '';
    pintar();
  }

  function pintar() {
    const automatizacion = enlace.estado();
    const enCurso = ocupado();
    if (enCurso && !veniaEnCurso) siguiendo = true;
    veniaEnCurso = enCurso;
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
    const pasaron = casos.filter((item) => item.estado === 'pasó').length;
    const fallaron = casos.filter((item) => item.estado === 'falló').length;
    const pendientes = casos.length - pasaron;

    seccion.querySelector('#titulo-auto').textContent = titulo || requerimiento;
    seccion.querySelector('#contador').textContent = `${pasaron}/${casos.length}`;
    const barra = seccion.querySelector('#barra-auto');
    if (!barra.querySelector('.falla')) barra.innerHTML = '<span class="ok" style="inline-size:0"></span><span class="falla" style="inline-size:0"></span>';
    barra.querySelector('.ok').style.inlineSize = `${(pasaron / (casos.length || 1)) * 100}%`;
    barra.querySelector('.falla').style.inlineSize = `${(fallaron / (casos.length || 1)) * 100}%`;

    const lista = seccion.querySelector('#lista-casos');
    const enfocado = lista.contains(document.activeElement) ? document.activeElement.dataset.caso : '';
    lista.innerHTML = casos.map((item) => filaCaso(item, elegido, enCurso ? enCorrida(item.id)?.estado : '', !enCurso && !corriendo && item.estado !== 'pasó' && aMedias[item.id], esRecien(item))).join('');
    if (enfocado) lista.querySelector(`[data-caso="${CSS.escape(enfocado)}"]`)?.focus();

    const lanzar = seccion.querySelector('#automatizar-pendientes');
    lanzar.hidden = enCurso || !pendientes;
    if (!lanzar.disabled) lanzar.innerHTML = `Crear ${pendientes === 1 ? '1 caso' : `${pendientes} casos`}`;

    const panel = seccion.querySelector('#detalle-plan');
    const motivo = !enCurso && corrida?.estado === 'fallo' ? corrida.motivo ?? '' : '';
    const firma = JSON.stringify([caso, corriendo, enCurso, motivo]);
    if (firma !== firmaDetalle) {
      firmaDetalle = firma;
      panel.innerHTML = caso ? detalle(caso, requerimiento, corriendo, enCurso, motivo) : '<p>Este plan no tiene casos.</p>';
    }
    seccion.querySelector('#controles-auto').hidden = false;
    seccion.classList.toggle('trabajando', enCurso);
    seccion.querySelector('#pausar-auto').hidden = !enCurso;
    seccion.querySelector('#detener-auto').hidden = !enCurso;
    seccion.querySelector('#nota-auto input').placeholder = enCurso ? 'Dile algo a Claude…' : porArreglar(caso) ? (caso.id === editando ? `Qué cambiar en ${caso.id}…` : `Cómo arreglar ${caso.id}…`) : `Pista para ${caso?.id ?? 'el caso'}…`;
    seccion.querySelector('.consumo-auto').hidden = !enCurso && !automatizacion.tokens && !seccion.querySelector('#cuota-auto').childElementCount;
    seccion.querySelector('.panel-archivos').hidden = !automatizacion.archivos?.length;
    pintarModo(caso, enCurso);
    pintarExcel(caso);
    const listo = seccion.querySelector('#todo-listo');
    listo.hidden = enCurso || !casos.length || Boolean(pendientes);
    listo.querySelector('strong').textContent = casos.length === 1 ? 'El caso pasa.' : `Los ${casos.length} casos pasan.`;
    pintarIconos(seccion);
  }

  function montar(nuevaSeccion, nuevoEnlace) {
    seccion = nuevaSeccion;
    enlace = nuevoEnlace;
    seccion.classList.add('crear', 'tres');
    seccion.querySelector('.bitacora-auto').hidden = true;
    seccion.querySelector('.panel-codigo .pestanas-codigo').after(seccion.querySelector('.panel-archivos'));
    const detallePlan = Object.assign(document.createElement('div'), { id: 'detalle-plan', className: 'tarjeta panel-detalle' });
    detallePlan.setAttribute('aria-label', 'Caso elegido');
    seccion.querySelector('#nota-auto').addEventListener('submit', (evento) => {
      if (ocupado()) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      void decir(evento.target);
    }, true);
    seccion.querySelector('#cola-casos').outerHTML = '<ul class="casos-existentes" id="lista-casos" aria-label="Casos"></ul>';
    seccion.querySelector('.bitacora-auto').open = false;
    seccion.querySelector('#controles-auto').insertAdjacentHTML('afterbegin', `<p class="modo-chat" id="modo-chat"><strong class="titulo-chat">${icono('sparkles')}Habla con Claude</strong><span role="status"></span><button type="button" class="enlace-boton" hidden>Cancelar</button></p>`);
    seccion.querySelector('#modo-chat button').addEventListener('click', dejarDeEditar);
    seccion.querySelector('.vista-mini').insertAdjacentHTML('beforeend', '<p class="mini-quieto">El navegador de Claude aparece aquí cuando crees un caso.</p>');
    seccion.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape') return;
      seccion.querySelector('.menu-editar')?.removeAttribute('open');
      dejarDeEditar();
    });
    seccion.addEventListener('click', (evento) => {
      if (!evento.target.closest('.menu-editar')) seccion.querySelector('.menu-editar')?.removeAttribute('open');
    });
    const lado = seccion.querySelector('.lado-auto');
    const centro = seccion.querySelector('.zona-codigo');
    const panelCodigo = centro.querySelector('.panel-codigo');
    const tope = seccion.querySelector('.tope-auto');
    lado.prepend(seccion.querySelector('#lista-casos'));
    lado.append(seccion.querySelector('#oficina-auto'));
    centro.prepend(detallePlan, seccion.querySelector('#pausa-auto'), seccion.querySelector('#preguntas-auto'), seccion.querySelector('#resumen-auto'));
    panelCodigo.insertAdjacentHTML('afterend', `<p class="debe-verse" id="debe-verse" hidden>${icono('circle-check')}<strong>Debe verse</strong><span></span></p>
      <p class="todo-listo" id="todo-listo" role="status" hidden>${icono('circle-check')}<span><strong></strong> <a href="#/documentacion/${encodeURIComponent(requerimiento)}">Ver la evidencia</a></span></p>`);
    centro.append(seccion.querySelector('#controles-auto'));
    tope.insertAdjacentHTML('beforeend', `<div class="barra" id="acciones-plan">
      <a class="boton" href="/api/requerimientos/${encodeURIComponent(requerimiento)}/resultados.csv" download>${icono('download')}Resultados</a>
      <button class="boton boton-primario" type="button" id="automatizar-pendientes"></button>
    </div>`);
    const consumo = tope.querySelector('.consumo-auto');
    const gastoAuto = consumo.querySelector('#gasto-auto');
    const globo = Object.assign(document.createElement('div'), { id: 'globo-consumo', className: 'globo-consumo' });
    globo.append(consumo.querySelector('#cuota-auto'));
    globo.insertAdjacentHTML('beforeend', `<p class="nota-consumo">${esc(gastoAuto.title)}</p>`);
    gastoAuto.removeAttribute('title');
    consumo.append(globo);
    consumo.tabIndex = 0;
    consumo.setAttribute('aria-describedby', 'globo-consumo');
    const pestanas = panelCodigo.querySelector('.pestanas-codigo');
    pestanas.insertAdjacentHTML('afterbegin', `<button type="button" role="tab" class="pestana-codigo pestana-excel" data-capa="excel" aria-selected="false">${icono('file-spreadsheet')}Excel</button>`);
    panelCodigo.querySelector('#codigo-vivo').insertAdjacentHTML('afterend', '<div class="excel-vivo" id="excel-vivo" role="tabpanel" aria-label="Lo que dice el Excel"></div>');
    pestanas.addEventListener('click', (evento) => {
      const pestana = evento.target.closest('.pestana-codigo');
      if (pestana?.dataset.capa === 'excel') ver('excel');
      else if (pestana?.classList.contains('con-codigo')) ver('codigo');
    });
    new MutationObserver(() => {
      if (enlace.hayCodigo() && !panelCodigo.querySelector('#caso-en-espera')) ver('codigo');
    }).observe(panelCodigo.querySelector('#codigo-vivo'), { childList: true });
    seccion.querySelector('.zona-navegador').insertAdjacentHTML('beforeend', `<section class="tarjeta evidencia-auto" aria-labelledby="titulo-evidencia">
      <h2 id="titulo-evidencia">${icono('images')}Evidencia por paso<span class="caso-evidencia" id="caso-evidencia"></span></h2>
      <ol class="evidencia-pasos" id="evidencia-pasos"></ol>
    </section>`);
    ver(ocupado() && enlace.hayCodigo() ? 'codigo' : 'excel');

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
      editando = '';
      siguiendo = actual()?.id === elegido;
      history.replaceState(null, '', `${base}${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(elegido)}`);
      viajar(fila.querySelector('.nombre-caso'));
    });
    detallePlan.addEventListener('click', (evento) => {
      const boton = evento.target.closest('button');
      if (boton?.id === 'correr') void correr();
      else if (boton?.id === 'detener') api('POST', esExistente() ? '/api/ayudante/detener' : '/api/detener', {});
      else if (boton?.id === 'con-claude') void automatizar(boton, elegido);
      else if (boton?.id === 'editar-con-claude') void editarConClaude();
    });
    const lanzar = seccion.querySelector('#automatizar-pendientes');
    lanzar.addEventListener('click', () => automatizar(lanzar));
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
    },
  };
}
