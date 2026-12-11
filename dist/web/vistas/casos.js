import { api, avisar, esc, fechaCorta, rutaArchivo, spinner } from '../api.js';
import { activarDocumentos, botonDocumentos } from '../documentos.js';
import { incompleto, pasosPendientes } from '../ejecutables.js';
import { icono, pintarIconos } from '../iconos.js';
import { rutaDelPdf } from '../nombres.js';
import { escuchar, vivo } from '../vivo.js';
import { etiquetasDe } from './existente.js';

export const ESTADOS = {
  'pasó': { icono: 'circle-check', clase: 'ok', etiqueta: 'Pasó' },
  'falló': { icono: 'circle-x', clase: 'falla', etiqueta: 'Falló' },
  'falta automatizar': { icono: 'pencil', clase: 'pendiente', etiqueta: 'Falta automatizar' },
  'sin ejecutar': { icono: 'circle', clase: 'neutro', etiqueta: 'Sin ejecutar' },
  'sin escenario': { icono: 'circle-dashed', clase: 'neutro', etiqueta: 'Sin prueba' },
  'no automatizable': { icono: 'ban', clase: 'neutro', etiqueta: 'No automatizable' },
  'defecto conocido': { icono: 'bug', clase: 'pendiente', etiqueta: 'Defecto conocido' },
};

const FILTROS = [
  ['todos', 'Todos', 'list-checks', 'neutro'],
  ['pasó', 'Pasaron', 'circle-check', 'ok'],
  ['falló', 'Fallaron', 'circle-x', 'falla'],
];

const listos = (datos) => datos.casos.filter((caso) => caso.escenarios.length);
const ejecutables = (datos) => listos(datos).filter((caso) => !incompleto(caso));

function acciones(datos, elegidos) {
  if (vivo.ejecutando) return `<button class="boton boton-peligro" type="button" id="detener">${icono('square')}Detener</button>`;
  const casos = ejecutables(datos);
  if (!casos.length) return '';
  const fallidos = casos.filter((caso) => caso.estado === 'falló').length;
  return [
    fallidos ? `<button class="boton" type="button" data-ejecutar-fallidos>${icono('play')}Solo los que fallaron (${fallidos})</button>` : '',
    `<button class="boton boton-primario" type="button" data-ejecutar-elegidos${elegidos ? '' : ' disabled'}>${icono('play')}Ejecutar ${elegidos === 1 ? '1 caso' : `${elegidos} casos`}</button>`,
    listos(datos).every((caso) => caso.estado === 'pasó') ? `<a class="boton" href="#/evidencias">${icono('images')}Ver evidencia</a>` : '',
  ].join('');
}

const PALABRAS = { Given: 'Dado', When: 'Cuando', Then: 'Entonces', And: 'Y', But: 'Pero' };

export function tituloDePaso(titulo) {
  const coincidencia = /^(Given|When|Then|And|But)\s+(.*)$/.exec(titulo);
  if (!coincidencia) return esc(titulo);
  return `<b class="palabra">${PALABRAS[coincidencia[1]]}</b> ${esc(coincidencia[2])}`;
}

function duracion(inicio, fin) {
  if (!inicio || !fin) return '';
  const segundos = (new Date(fin) - new Date(inicio)) / 1000;
  if (segundos < 0.05) return '';
  return `${segundos.toLocaleString('es-CL', { maximumFractionDigits: 1 })} s`;
}

function iconoDeResultado(estado) {
  if (estado === 'en curso') return spinner('chico');
  if (estado === 'passed') return icono('circle-check', 'ok');
  if (estado === 'skipped') return icono('circle-dashed', 'neutro');
  if (estado) return icono('circle-x', 'falla');
  return icono('circle', 'neutro');
}

function coincide(caso, filtro, busqueda) {
  if (filtro !== 'todos' && caso.estado !== filtro) return false;
  const texto = `${caso.id} ${caso.nombre}`.toLowerCase();
  return !busqueda || texto.includes(busqueda.toLowerCase());
}

function filaCaso(caso, seleccionado, marcado) {
  const estado = ESTADOS[caso.estado];
  return `<li class="fila-ejecutar"><input type="checkbox" data-marcar="${esc(caso.id)}" aria-label="Ejecutar ${esc(caso.id)}"${incompleto(caso) ? ' disabled title="Le faltan pasos: termínalo en Crear"' : marcado ? ' checked' : ''}><button type="button" class="fila-caso ${seleccionado ? 'seleccionada' : ''}" data-caso="${esc(caso.id)}" aria-pressed="${seleccionado}">
    ${icono(estado.icono, estado.clase)}<span class="codigo">${esc(caso.id)}</span><span class="fila-nombre">${esc(caso.nombre || 'Sin nombre')}</span>
    <span class="oculto-visual">${estado.etiqueta}</span></button></li>`;
}

function arbolDePasos(escenario, ids, nivel = 0) {
  return ids.map((id) => {
    const paso = escenario.pasos.get(id);
    const hijos = paso.hijos.length ? `<ol class="pasos-hijos">${arbolDePasos(escenario, paso.hijos, nivel + 1)}</ol>` : '';
    const captura = paso.captura
      ? `<button type="button" class="miniatura" data-captura="/target/ui/${esc(paso.captura)}" data-titulo="${esc(paso.titulo)}"><img src="/target/ui/${esc(paso.captura)}" alt="Captura: ${esc(paso.titulo)}" loading="lazy"></button>`
      : '';
    const error = paso.error && !paso.hijos.length ? `<p class="paso-error">${esc(paso.error)}</p>` : '';
    const terminado = paso.estado && paso.estado !== 'en curso';
    const recien = terminado && !paso.animado;
    if (terminado) paso.animado = true;
    return `<li class="paso nivel-${nivel} ${paso.estado === 'en curso' ? 'paso-activo' : ''} ${recien ? 'paso-recien' : ''}">
      <div class="paso-linea">${iconoDeResultado(paso.estado)}<span class="paso-texto">${tituloDePaso(paso.titulo)}</span><span class="texto-suave duracion">${duracion(paso.inicio, paso.fin)}</span></div>
      ${error}${captura}${hijos}</li>`;
  }).join('');
}

function panelVivo(propias, conPdf) {
  if (!vivo.ejecutando && vivo.orden.length && !vivo.orden.some((id) => propias.has(vivo.escenarios.get(id).rutaFeature))) return '';
  if (vivo.orden.length === 0 && !vivo.ejecutando && !vivo.consola) return '';
  const sinEscenarios = vivo.orden.length === 0 && !vivo.ejecutando;
  const escenarios = vivo.orden.map((id) => vivo.escenarios.get(id));
  const fallidos = escenarios.filter((escenario) => !['passed', 'skipped', 'en curso'].includes(escenario.estado));
  const celebrar = !vivo.ejecutando && vivo.resultado === 'passed' && !vivo.celebrado;
  if (celebrar) vivo.celebrado = true;
  const titulo = sinEscenarios ? 'La ejecución terminó sin pruebas' : vivo.ejecutando ? 'Ejecución en curso' : vivo.resultado === 'passed' ? 'Última ejecución: pasó' : 'Última ejecución';
  const bloques = escenarios.map((escenario) => {
    const abierto = escenario.estado !== 'passed' || (vivo.ejecutando && escenarios.length === 1);
    return `<details class="escenario-vivo" ${abierto ? 'open' : ''}>
      <summary>${iconoDeResultado(escenario.estado)}<span>${esc(escenario.titulo)}${escenario.ejemplo ? ` <span class="texto-suave">${esc(escenario.ejemplo)}</span>` : ''}</span>
        <span class="texto-suave ruta">${esc(escenario.rutaFeature)}</span></summary>
      <ol class="pasos">${arbolDePasos(escenario, escenario.raices)}</ol>
    </details>`;
  }).join('');
  const sinAutomatizar = fallidos.filter((escenario) => escenario.error?.startsWith('Falta automatizar'));
  const pendientes = sinAutomatizar.length ? `<div class="tarjeta tarjeta-aviso" role="status">${icono('pencil')}<div>
      <strong>${sinAutomatizar.length === 1 ? 'Falta automatizar 1 prueba' : `Faltan automatizar ${sinAutomatizar.length} pruebas`}</strong>
      <p>Termínalas en el paso Crear.</p></div></div>` : '';
  const errores = pendientes + fallidos.filter((escenario) => !sinAutomatizar.includes(escenario)).map((escenario) => `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div>
      <strong>${esc(escenario.titulo)} falló</strong><p>${esc(escenario.error ?? 'Revisa el paso marcado en rojo.')}</p>
      <div class="enlaces">${conPdf.has(escenario.rutaFeature) ? `<a href="${rutaArchivo(rutaDelPdf(escenario))}" target="_blank">Abrir PDF</a>` : ''}
      <a href="/target/Reporte-Allure.html" target="_blank">Ver Allure</a><a href="#/evidencias">Ver traza</a></div></div></div>`).join('');
  const iconoTitulo = vivo.ejecutando ? spinner('chico') : vivo.resultado === 'passed' ? icono('circle-check', 'ok') : '';
  return `<section class="tarjeta panel-vivo ${celebrar ? 'celebrar' : ''} ${vivo.ejecutando ? 'en-curso' : ''}" aria-labelledby="titulo-vivo">
    <div class="panel-cabeza"><h2 id="titulo-vivo">${iconoTitulo}${titulo}</h2>
      <span class="texto-suave">${vivo.total || escenarios.length ? `${vivo.terminados} de ${vivo.total || escenarios.length} pruebas` : 'Preparando…'}</span></div>
    <progress class="avance" max="${Math.max(vivo.total, 1)}" value="${vivo.terminados}" aria-labelledby="titulo-vivo"></progress>
    ${errores}${bloques}
    <details class="consola" ${sinEscenarios ? 'open' : ''}><summary>${icono('terminal')}Salida de la consola</summary><pre>${esc(vivo.consola || 'Sin salida todavía.')}</pre></details>
  </section>`;
}

function detalleCaso(caso, requerimiento, datos) {
  if (!caso) return '<div class="tarjeta vacio">Elige un caso de la lista.</div>';
  const estado = ESTADOS[caso.estado];
  const tags = [...new Set(caso.escenarios.flatMap((escenario) => escenario.tags))];
  const escenarios = caso.escenarios.map((escenario) => `<li class="escenario-guardado">
      ${iconoDeResultado(escenario.resultado)}<div><strong>${esc(escenario.titulo)}</strong>
      <span class="texto-suave">${esc(escenario.rutaFeature)}${escenario.fecha ? ` · ${fechaCorta(escenario.fecha)}` : ''}</span>
      ${escenario.pasosSinDefinir ? `<span class="chip chip-pendiente">${pasosPendientes(escenario.pasosSinDefinir)}</span>` : ''}
      ${escenario.error ? `<p class="paso-error">${esc(escenario.error)}</p>` : ''}</div>
      <div class="enlaces">
        ${escenario.fecha && escenario.pdf ? `<a href="${rutaArchivo(rutaDelPdf(escenario))}" target="_blank">PDF</a>` : ''}
      </div></li>`).join('');
  const crear = `<a class="boton${caso.estado === 'falló' || incompleto(caso) ? ' boton-primario' : ''}" href="#/automatizar/${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(caso.id)}">${icono('pencil')}${caso.estado === 'falló' ? 'Arreglar en Crear' : 'Abrir en Crear'}</a>
    <button class="boton" type="button" data-ejecutar="${esc(etiquetasDe(caso, requerimiento))}" ${incompleto(caso) ? 'disabled title="Le faltan pasos: termínalo en Crear"' : vivo.ejecutando ? 'disabled' : ''}>${icono('play')}Ejecutar caso</button>`;
  return `<section class="tarjeta detalle" aria-labelledby="titulo-caso">
    <div class="detalle-cabeza">
      <div class="detalle-titulo">
        <div class="chips">${tags.map((tag) => `<span class="chip">${esc(tag)}</span>`).join('') || `<span class="chip">@${esc(caso.id)}</span>`}</div>
        <h2 id="titulo-caso">${esc(caso.nombre || caso.id)}</h2>
        <p class="estado-caso ${estado.clase}">${icono(estado.icono)}${estado.etiqueta}</p>
      </div>
      <div class="acciones">${crear}</div>
    </div>
    ${escenarios ? `<ul class="lista-escenarios">${escenarios}</ul>` : ''}
    <details class="excel" ${caso.escenarios.length === 0 ? 'open' : ''}><summary>${icono('file-spreadsheet')}Lo que dice el Excel</summary>
      <dl><dt>Pasos</dt><dd>${esc(caso.pasos || 'Sin pasos en el Excel.')}</dd>
      <dt>Resultado esperado</dt><dd>${esc(caso.esperado || 'Sin resultado esperado en el Excel.')}</dd>
      ${caso.datos ? `<dt>Datos de entrada</dt><dd>${esc(caso.datos)}</dd>` : ''}</dl>
      <p class="texto-suave">${datos.hoja ? `Hoja "${esc(datos.hoja)}" de ` : 'De '}${esc(datos.archivo)}</p></details>
  </section>`;
}

export async function vistaCasos(contenedor, requerimiento, parametros) {
  let datos = await api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`);
  if (!datos.archivo && datos.casos.length === 0) {
    contenedor.innerHTML = `<section class="tarjeta paso-vacio"><h1>No encuentro este plan</h1><p class="texto-suave">«${esc(requerimiento)}» no tiene Excel ni casos. Sube uno para empezar.</p><a class="boton boton-primario" href="#/">Subir un Excel</a></section>`;
    return;
  }
  let filtro = parametros.get('filtro') ?? 'todos';
  let busqueda = '';
  let seleccionado = parametros.get('caso') ?? (listos(datos).find((caso) => caso.estado === 'falló') ?? listos(datos)[0])?.id;
  const desmarcados = new Set();
  const marcados = () => ejecutables(datos).filter((caso) => !desmarcados.has(caso.id));
  const totales = (valor) => listos(datos).filter((caso) => coincide(caso, valor, '')).length;
  contenedor.innerHTML = `<header class="cabecera-vista">
      <div><span class="chip chip-req">${esc(requerimiento)}</span><h1>${esc(datos.titulo || datos.archivo || requerimiento)}</h1></div>
      <div class="barra">
        ${datos.casos.length > 10 ? `<label class="buscador">${icono('search')}<span class="oculto-visual">Buscar caso</span><input type="search" id="buscar" placeholder="Buscar caso… (/)" aria-keyshortcuts="/"></label>` : ''}
        ${botonDocumentos()}
        <a class="boton" href="/api/requerimientos/${encodeURIComponent(requerimiento)}/resultados.csv" download>${icono('download')}Resultados</a>
        <span id="elegir-navegador"></span>
        <span id="boton-ejecucion" class="barra"></span>
      </div>
    </header>
    <div class="cifras" role="radiogroup" aria-label="Filtrar casos" id="filtros"></div>
    <div class="cuerpo-casos">
      <nav class="tarjeta lista-casos" aria-label="Casos"><div class="marcar-casos" id="marcar-casos"></div><ul id="lista-casos"></ul></nav>
      <div class="columna-detalle">
        <div id="vivo"></div>
        <div id="detalle"></div>
        <details class="tarjeta notas" id="notas"><summary>${icono('notebook-text')}Notas del avance</summary><div id="texto-notas" class="texto-suave">${spinner('chico')} Cargando…</div></details>
      </div>
    </div>`;

  const pintarCifras = () => {
    contenedor.querySelector('#filtros').innerHTML = FILTROS.map(([valor, etiqueta, nombre, clase]) =>
      `<label class="cifra"><input type="radio" name="filtro" value="${valor}" ${valor === filtro ? 'checked' : ''} class="oculto-visual"><span class="cifra-etiqueta ${clase}">${icono(nombre)}${etiqueta}</span><span class="numero">${totales(valor)}</span></label>`).join('');
    pintarBoton();
  };

  const pintarLista = () => {
    const visibles = listos(datos).filter((caso) => coincide(caso, filtro, busqueda));
    const faltan = datos.casos.length - listos(datos).length;
    const aviso = faltan ? `<li class="vacio-chico">${faltan === 1 ? '1 caso aún no tiene prueba' : `${faltan} casos aún no tienen prueba`}. <a href="#/automatizar/${encodeURIComponent(requerimiento)}">Ir a Crear</a></li>` : '';
    contenedor.querySelector('#lista-casos').innerHTML = (visibles.length
      ? visibles.map((caso) => filaCaso(caso, caso.id === seleccionado, !desmarcados.has(caso.id))).join('')
      : listos(datos).length ? '<li class="vacio">Ningún caso coincide con el filtro.</li>' : '') + aviso;
  };

  const elegirFallido = () => {
    const fallidos = [...vivo.escenarios.values()].filter((escenario) => !['passed', 'skipped', 'en curso'].includes(escenario.estado));
    const casos = datos.casos.filter((caso) => caso.escenarios.some((propio) => fallidos.some((fallido) => fallido.rutaFeature === propio.rutaFeature && fallido.titulo === propio.titulo)));
    if (casos.length && !casos.some((caso) => caso.id === seleccionado)) seleccionado = casos[0].id;
  };

  const pintarDetalle = () => {
    contenedor.querySelector('#detalle').innerHTML = detalleCaso(datos.casos.find((caso) => caso.id === seleccionado), requerimiento, datos);
  };

  const pintarMarcado = () => {
    const posibles = ejecutables(datos);
    const caja = contenedor.querySelector('#marcar-casos');
    caja.hidden = posibles.length < 2;
    if (caja.hidden) return;
    const fallidos = posibles.filter((caso) => caso.estado === 'falló');
    const elegidos = marcados();
    const modo = elegidos.length === posibles.length ? 'todos' : !elegidos.length ? 'ninguno'
      : fallidos.length && elegidos.length === fallidos.length && elegidos.every((caso) => caso.estado === 'falló') ? 'fallidos' : '';
    const opciones = [['todos', 'Todos'], ['ninguno', 'Ninguno'], ...(fallidos.length ? [['fallidos', `Solo fallidos (${fallidos.length})`]] : [])];
    const html = `<span>Ejecutar:</span><span class="segmentado" role="group" aria-label="Qué casos ejecutar">${opciones.map(([valor, texto]) => `<button type="button" data-marcar-modo="${valor}" aria-pressed="${valor === modo}">${texto}</button>`).join('')}</span><output aria-live="polite">${elegidos.length} de ${posibles.length}</output>`;
    if (caja.dataset.html !== html) {
      const habia = Boolean(caja.dataset.html);
      caja.dataset.html = html;
      caja.innerHTML = html;
      if (habia && !matchMedia('(prefers-reduced-motion: reduce)').matches) caja.querySelector('output')?.animate([{ opacity: 0.25, translate: '0 -5px' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  };

  const pintarBoton = () => {
    pintarMarcado();
    const destino = contenedor.querySelector('#boton-ejecucion');
    const html = acciones(datos, marcados().length);
    if (destino.dataset.html === html) return;
    destino.dataset.html = html;
    destino.innerHTML = html;
    pintarIconos(destino);
  };

  let pendiente = false;
  const pintarVivo = () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      const caja = contenedor.querySelector('#vivo');
      const consolaAbierta = caja.querySelector('.consola')?.open;
      const propios = datos.casos.flatMap((caso) => caso.escenarios);
      caja.innerHTML = panelVivo(new Set(propios.map((escenario) => escenario.rutaFeature)), new Set(propios.filter((escenario) => escenario.pdf).map((escenario) => escenario.rutaFeature)));
      contenedor.querySelector('.columna-detalle').classList.toggle('ejecutando', vivo.ejecutando);
      if (consolaAbierta) caja.querySelector('.consola').open = true;
      const pre = caja.querySelector('.consola pre');
      if (pre) pre.scrollTop = pre.scrollHeight;
      pintarBoton();
      pintarDetalle();
      pintarCifras();
    });
  };

  let recarga = null;
  let terminoLaEjecucion = false;
  const recargarDatos = () => {
    clearTimeout(recarga);
    recarga = setTimeout(async () => {
      datos = await api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`);
      if (terminoLaEjecucion) elegirFallido();
      terminoLaEjecucion = false;
      pintarCifras();
      pintarLista();
      pintarDetalle();
      pintarVivo();
    }, 600);
  };

  pintarCifras();
  pintarLista();
  pintarDetalle();
  pintarVivo();

  const pintarNavegador = ({ disponible, elegido, instalados }) => {
    contenedor.querySelector('#elegir-navegador').innerHTML = disponible ? `<span class="segmentado" role="group" aria-label="Navegador de las pruebas">${[['chrome', 'Chrome'], ['msedge', 'Edge']].map(([canal, nombre]) =>
      `<button type="button" data-canal="${canal}" aria-pressed="${canal === elegido}"${instalados.includes(canal) ? '' : ' disabled title="No está instalado"'}>${nombre}</button>`).join('')}</span>` : '';
  };
  api('GET', '/api/navegador').then(pintarNavegador, () => undefined);

  const ejecutarTags = async (boton, tags, nombre) => {
    boton.disabled = true;
    if (JSON.parse(sessionStorage.getItem('conexion') ?? 'null')?.ok === false) avisar('La última revisión de conexión falló. Si el sistema no abre, revisa la VPN.', 'falla');
    try {
      await api('POST', '/api/ejecutar', { tags, headless: localStorage.getItem('sinVentana') === 'true' });
      contenedor.querySelector('#vivo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      avisar(`Ejecutando ${nombre}`, 'info');
    } catch (error) {
      avisar(error.message, 'falla');
      boton.disabled = false;
    }
  };

  contenedor.addEventListener('keydown', (evento) => {
    const buscador = contenedor.querySelector('#buscar');
    if (evento.key !== '/' || !buscador || evento.target.closest('input, textarea, select')) return;
    evento.preventDefault();
    buscador.focus();
  });
  contenedor.querySelector('#buscar')?.addEventListener('input', (evento) => {
    busqueda = evento.target.value.trim();
    pintarLista();
  });
  contenedor.querySelector('#filtros').addEventListener('change', (evento) => {
    filtro = evento.target.value;
    pintarLista();
  });
  contenedor.querySelector('#marcar-casos').addEventListener('click', (evento) => {
    const modo = evento.target.closest('[data-marcar-modo]')?.dataset.marcarModo;
    if (!modo) return;
    desmarcados.clear();
    for (const caso of ejecutables(datos)) if (modo === 'ninguno' || (modo === 'fallidos' && caso.estado !== 'falló')) desmarcados.add(caso.id);
    pintarLista();
    pintarBoton();
  });
  contenedor.querySelector('#lista-casos').addEventListener('change', (evento) => {
    const id = evento.target.dataset.marcar;
    if (!id) return;
    if (evento.target.checked) desmarcados.delete(id);
    else desmarcados.add(id);
    pintarBoton();
  });
  contenedor.querySelector('#lista-casos').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-caso]');
    if (!boton) return;
    seleccionado = boton.dataset.caso;
    history.replaceState(null, '', `#/req/${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(seleccionado)}`);
    pintarLista();
    pintarDetalle();
  });
  contenedor.addEventListener('click', async (evento) => {
    const canal = evento.target.closest('[data-canal]');
    if (canal) {
      try {
        pintarNavegador(await api('PUT', '/api/navegador', { canal: canal.dataset.canal }));
      } catch (error) {
        avisar(error.message, 'falla');
      }
    }
    const uno = evento.target.closest('[data-ejecutar]');
    if (uno) await ejecutarTags(uno, uno.dataset.ejecutar, uno.dataset.ejecutar.split(' ')[0]);
    const varios = evento.target.closest('[data-ejecutar-elegidos], [data-ejecutar-fallidos]');
    if (varios) {
      const casos = varios.hasAttribute('data-ejecutar-fallidos') ? ejecutables(datos).filter((caso) => caso.estado === 'falló') : marcados();
      const todos = casos.map((caso) => caso.id).map((id) => `@${id}`).join(' or ');
      const delRequerimiento = casos.every((caso) => etiquetasDe(caso, requerimiento).includes(' and '));
      await ejecutarTags(varios, delRequerimiento ? `(${todos}) and @${requerimiento}` : todos, casos.length === 1 ? casos[0].id : `${casos.length} casos`);
    }
    if (evento.target.closest('#detener')) {
      await api('POST', '/api/detener');
      avisar('Se pidió detener la ejecución.', 'info');
    }
  });

  api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/avance`).then(({ texto }) => {
    contenedor.querySelector('#texto-notas').innerHTML = texto
      ? `<pre class="notas-texto">${esc(texto)}</pre>`
      : `Todavía no hay notas. Claude las escribe en avance/${esc(requerimiento)}.md mientras automatiza.`;
  }).catch(() => {
    contenedor.querySelector('#texto-notas').textContent = 'No se pudieron leer las notas.';
  });

  const dejarDeEscuchar = escuchar((evento) => {
    pintarVivo();
    if (evento.tipo === 'proceso' && evento.estado === 'fin') terminoLaEjecucion = true;
    if ((evento.tipo === 'escenario' && evento.estado === 'fin') || (evento.tipo === 'proceso' && evento.estado === 'fin')) recargarDatos();
  });
  pintarIconos(contenedor);
  activarDocumentos(contenedor, requerimiento);
  return () => {
    dejarDeEscuchar();
    clearTimeout(recarga);
  };
}
