import { borrarAMedias, botonBorrar, buscarAMedias } from '../aMedias.js';
import { api, avisar, conCarga, esc, fechaCorta, rutaArchivo, spinner } from '../api.js';
import { activarDocumentos, botonDocumentos } from '../documentos.js';
import { conClaude } from '../asistente.js';
import { icono, pintarIconos } from '../iconos.js';
import { rutaDelPdf } from '../nombres.js';
import { escuchar, vivo } from '../vivo.js';
import { pestanasPlan } from '../pestanasPlan.js';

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
  ['por automatizar', 'Por automatizar', 'pencil', 'pendiente'],
];

function siguientePaso(datos, requerimiento) {
  const enlaceReq = encodeURIComponent(requerimiento);
  const contar = (estado) => datos.casos.filter((caso) => caso.estado === estado);
  const sinEscenario = contar('sin escenario');
  const faltan = contar('falta automatizar');
  const pendientes = datos.casos.filter((caso) => ['sin ejecutar', 'falló'].includes(caso.estado));
  let contenido;
  if (vivo.ejecutando) {
    contenido = [spinner(), 'Ejecutando las pruebas', 'Mira cada paso en vivo aquí abajo. Puedes seguir trabajando.', ''];
  } else if (!datos.casos.length) {
    contenido = [icono('file-spreadsheet'), 'El Excel no tiene casos con las columnas elegidas', 'Vuelve a subirlo y elige las columnas correctas.',
      `<a class="boton boton-primario" href="#/">${icono('file-up')}Subir otra vez</a>`];
  } else if (sinEscenario.length && conClaude()) {
    contenido = [icono('sparkles'), 'Claude crea y automatiza las pruebas',
      `${sinEscenario.length === 1 ? 'Queda 1 caso' : `Quedan ${sinEscenario.length} casos`} sin prueba. Los ves en vivo mientras los escribe.`,
      `<div class="acciones"><a class="boton boton-fantasma" href="#/req/${enlaceReq}/editor?caso=${encodeURIComponent(sinEscenario[0].id)}">Crear a mano</a><button class="boton boton-primario boton-grande" type="button" data-automatizar>${icono('sparkles')}Automatizar con Claude</button></div>`];
  } else if (sinEscenario.length) {
    contenido = [icono('pencil'), `Crea la prueba de ${esc(sinEscenario[0].id)}`,
      `${sinEscenario.length === 1 ? 'Es el último caso' : `Quedan ${sinEscenario.length} casos`} sin prueba. Se arma con lo que dice el Excel; tú solo la revisas.`,
      `<a class="boton boton-primario boton-grande" href="#/req/${enlaceReq}/editor?caso=${encodeURIComponent(sinEscenario[0].id)}">Crear prueba${icono('arrow-right')}</a>`];
  } else if (faltan.length && conClaude()) {
    contenido = [icono('sparkles'), 'Claude automatiza los pasos nuevos',
      `${faltan.length} ${faltan.length === 1 ? 'caso tiene' : 'casos tienen'} pasos marcados "Falta automatizar". Los ves en vivo mientras los escribe.`,
      `<button class="boton boton-primario boton-grande" type="button" data-automatizar>${icono('sparkles')}Automatizar con Claude</button>`];
  } else if (faltan.length) {
    contenido = [icono('terminal'), 'Pide a Claude que automatice los pasos nuevos',
      `${faltan.length} ${faltan.length === 1 ? 'caso tiene' : 'casos tienen'} pasos marcados "Falta automatizar". En Claude escribe <code>/runly:terminal</code> y él los implementa.`,
      `<button class="boton boton-primario boton-grande" type="button" data-copiar="/runly:terminal">${icono('check')}Copiar /runly:terminal</button>`];
  } else if (pendientes.length) {
    contenido = [icono('play'), 'Ejecuta las pruebas',
      `${pendientes.length} ${pendientes.length === 1 ? 'caso está listo' : 'casos están listos'} para ejecutar. Antes, confirma que la conexión esté en verde (arriba a la derecha).`,
      `<button class="boton boton-primario boton-grande" type="button" data-ejecutar="@${esc(requerimiento)}">${icono('play')}Ejecutar todo</button>`];
  } else {
    contenido = [icono('circle-check', 'ok'), '¡Todos los casos pasaron!', 'La evidencia quedó en PDF y en el reporte Allure.',
      `<a class="boton boton-primario boton-grande" href="#/evidencias">${icono('images')}Ver evidencia</a>`];
  }
  const [simbolo, titulo, texto, accion] = contenido;
  return `<section class="siguiente-paso" aria-labelledby="titulo-siguiente">
    <span class="siguiente-icono">${simbolo}</span>
    <div><h2 id="titulo-siguiente">${titulo}</h2><p>${texto}</p></div>
    ${accion}</section>`;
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
  if (filtro === 'por automatizar' && !['falta automatizar', 'sin escenario'].includes(caso.estado)) return false;
  if (!['todos', 'por automatizar'].includes(filtro) && caso.estado !== filtro) return false;
  const texto = `${caso.id} ${caso.nombre}`.toLowerCase();
  return !busqueda || texto.includes(busqueda.toLowerCase());
}

function filaCaso(caso, seleccionado, aMedias) {
  const estado = ESTADOS[caso.estado];
  return `<li><button type="button" class="fila-caso ${seleccionado ? 'seleccionada' : ''}" data-caso="${esc(caso.id)}" aria-pressed="${seleccionado}">
    ${icono(estado.icono, estado.clase)}<span class="codigo">${esc(caso.id)}</span><span class="fila-nombre">${esc(caso.nombre || 'Sin nombre')}</span>
    <span class="oculto-visual">${estado.etiqueta}</span></button>${aMedias ? botonBorrar(caso.id) : ''}</li>`;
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

function panelVivo() {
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
  const errores = fallidos.map((escenario) => `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div>
      <strong>${esc(escenario.titulo)} falló</strong><p>${esc(escenario.error ?? 'Revisa el paso marcado en rojo.')}</p>
      <div class="enlaces"><a href="${rutaArchivo(rutaDelPdf(escenario))}" target="_blank">Abrir PDF</a>
      <a href="/target/Reporte-Allure.html" target="_blank">Ver Allure</a><a href="#/evidencias">Ver traza</a></div></div></div>`).join('');
  const iconoTitulo = vivo.ejecutando ? spinner('chico') : vivo.resultado === 'passed' ? icono('circle-check', 'ok') : '';
  return `<section class="tarjeta panel-vivo ${celebrar ? 'celebrar' : ''} ${vivo.ejecutando ? 'en-curso' : ''}" aria-labelledby="titulo-vivo">
    <div class="panel-cabeza"><h2 id="titulo-vivo">${iconoTitulo}${titulo}</h2>
      <span class="texto-suave">${vivo.terminados} de ${vivo.total || escenarios.length} pruebas</span></div>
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
      ${escenario.pasosSinDefinir ? `<span class="chip chip-pendiente">${escenario.pasosSinDefinir} pasos por automatizar</span>` : ''}
      ${escenario.error ? `<p class="paso-error">${esc(escenario.error)}</p>` : ''}</div>
      <div class="enlaces">
        <a href="#/req/${encodeURIComponent(requerimiento)}/editor?ruta=${encodeURIComponent(`src/features/${escenario.rutaFeature}`)}">Editar</a>
        ${escenario.fecha ? `<a href="${rutaArchivo(rutaDelPdf(escenario))}" target="_blank">PDF</a>` : ''}
      </div></li>`).join('');
  const crear = caso.escenarios.length === 0
    ? `<a class="boton" href="#/req/${encodeURIComponent(requerimiento)}/editor?caso=${encodeURIComponent(caso.id)}">${icono('plus')}Crear prueba</a>`
    : `<button class="boton" type="button" data-ejecutar="@${esc(caso.id)}" ${vivo.ejecutando ? 'disabled' : ''}>${icono('play')}Ejecutar caso</button>`;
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
      <p class="texto-suave">Hoja "${esc(datos.hoja)}" de ${esc(datos.archivo)}</p></details>
  </section>`;
}

function chatDeArreglo(caso) {
  return `<form class="tarjeta chat-arreglo">
    <label for="texto-arreglo">${icono('sparkles')}${esc(caso.id)} falló. Dile a Claude cómo arreglarlo</label>
    <textarea id="texto-arreglo" name="texto" rows="2" maxlength="1000" required placeholder="Ej.: elimina el archivo que ya estaba cargado en el sistema"></textarea>
    <div><span class="texto-suave">Lo hace en el sistema o en el código y vuelve a probar. Lo ves en vivo.</span>
      <button class="boton boton-primario" type="submit">${icono('send')}Arreglar</button></div>
  </form>`;
}

export async function vistaCasos(contenedor, requerimiento, parametros) {
  const { automatizacion: corrida } = await api('GET', '/api/automatizacion');
  const propia = corrida?.requerimiento === requerimiento;
  if (propia && corrida.enCurso && !parametros.get('ver')) {
    location.replace(`#/automatizar/${encodeURIComponent(requerimiento)}`);
    return null;
  }
  let datos = await api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`);
  let filtro = parametros.get('filtro') ?? 'todos';
  let busqueda = '';
  let seleccionado = parametros.get('caso') ?? datos.casos[0]?.id;

  let aMedias = {};
  const totales = (valor) => datos.casos.filter((caso) => coincide(caso, valor, '')).length;
  contenedor.innerHTML = `${propia ? pestanasPlan(requerimiento, 'casos', corrida.enCurso) : ''}<header class="cabecera-vista">
      <div><span class="chip chip-req">${esc(requerimiento)}</span><h1>${esc(datos.titulo || datos.archivo || requerimiento)}</h1></div>
      <div class="barra">
        ${datos.casos.length > 10 ? `<label class="buscador">${icono('search')}<span class="oculto-visual">Buscar caso</span><input type="search" id="buscar" placeholder="Buscar caso…"></label>` : ''}
        ${botonDocumentos()}
        <a class="boton" href="/api/requerimientos/${encodeURIComponent(requerimiento)}/resultados.csv" download>${icono('download')}Resultados</a>
        <span id="boton-ejecucion"></span>
      </div>
    </header>
    <div id="siguiente"></div>
    <div class="cifras" role="radiogroup" aria-label="Filtrar casos" id="filtros"></div>
    <div class="cuerpo-casos">
      <nav class="tarjeta lista-casos" aria-label="Casos"><ul id="lista-casos"></ul></nav>
      <div class="columna-detalle">
        <div id="arreglo"></div>
        <div id="vivo"></div>
        <div id="detalle"></div>
        <details class="tarjeta notas" id="notas"><summary>${icono('notebook-text')}Notas del avance</summary><div id="texto-notas" class="texto-suave">${spinner('chico')} Cargando…</div></details>
      </div>
    </div>`;

  let ultimoSiguiente = '';
  const pintarCifras = () => {
    contenedor.querySelector('#filtros').innerHTML = FILTROS.map(([valor, etiqueta, nombre, clase]) =>
      `<label class="cifra"><input type="radio" name="filtro" value="${valor}" ${valor === filtro ? 'checked' : ''} class="oculto-visual"><span class="cifra-etiqueta ${clase}">${icono(nombre)}${etiqueta}</span><span class="numero">${totales(valor)}</span></label>`).join('');
    const siguiente = siguientePaso(datos, requerimiento);
    if (siguiente !== ultimoSiguiente) contenedor.querySelector('#siguiente').innerHTML = siguiente;
    ultimoSiguiente = siguiente;
  };

  const pintarLista = () => {
    const visibles = datos.casos.filter((caso) => coincide(caso, filtro, busqueda));
    contenedor.querySelector('#lista-casos').innerHTML = visibles.length
      ? visibles.map((caso) => filaCaso(caso, caso.id === seleccionado, !vivo.ejecutando && caso.estado !== 'pasó' && aMedias[caso.id])).join('')
      : `<li class="vacio">${datos.casos.length ? 'Ningún caso coincide con el filtro.' : 'El Excel no tiene casos con las columnas elegidas. Vuelve al inicio y súbelo de nuevo para elegir las columnas.'}</li>`;
  };

  const revisarMedias = async () => {
    const { automatizacion } = await api('GET', '/api/automatizacion');
    const ocupada = automatizacion?.enCurso && automatizacion.requerimiento === requerimiento;
    aMedias = ocupada ? {} : await buscarAMedias(requerimiento, datos.casos.filter((caso) => caso.estado !== 'pasó').map((caso) => caso.id));
    pintarLista();
  };

  const pintarArreglo = () => {
    const caso = datos.casos.find((item) => item.id === seleccionado);
    const id = conClaude() && !vivo.ejecutando && caso?.estado === 'falló' ? caso.id : '';
    const caja = contenedor.querySelector('#arreglo');
    if ((caja.dataset.caso ?? '') === id) return;
    caja.dataset.caso = id;
    caja.innerHTML = id ? chatDeArreglo(caso) : '';
    pintarIconos(caja);
  };

  const elegirFallido = () => {
    const fallidos = [...vivo.escenarios.values()].filter((escenario) => !['passed', 'skipped', 'en curso'].includes(escenario.estado));
    const casos = datos.casos.filter((caso) => caso.escenarios.some((propio) => fallidos.some((fallido) => fallido.rutaFeature === propio.rutaFeature && fallido.titulo === propio.titulo)));
    if (casos.length && !casos.some((caso) => caso.id === seleccionado)) seleccionado = casos[0].id;
  };

  const pintarDetalle = () => {
    pintarArreglo();
    contenedor.querySelector('#detalle').innerHTML = detalleCaso(datos.casos.find((caso) => caso.id === seleccionado), requerimiento, datos);
  };

  const pintarBoton = () => {
    contenedor.querySelector('#boton-ejecucion').innerHTML = vivo.ejecutando
      ? `<button class="boton boton-peligro" type="button" id="detener">${icono('square')}Detener</button>`
      : `${conClaude() && datos.casos.some((caso) => !['pasó', 'no automatizable', 'defecto conocido'].includes(caso.estado)) ? `<button class="boton" type="button" data-automatizar>${icono('sparkles')}Automatizar con Claude</button>` : ''}<button class="boton" type="button" data-ejecutar="@${esc(requerimiento)}">${icono('play')}Ejecutar todo</button>`;
  };

  let pendiente = false;
  const pintarVivo = () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      const caja = contenedor.querySelector('#vivo');
      const consolaAbierta = caja.querySelector('.consola')?.open;
      caja.innerHTML = panelVivo();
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
      void revisarMedias().catch(() => {});
    }, 600);
  };

  pintarCifras();
  pintarLista();
  pintarDetalle();
  pintarVivo();
  void revisarMedias().catch(() => {});

  contenedor.querySelector('#buscar')?.addEventListener('input', (evento) => {
    busqueda = evento.target.value.trim();
    pintarLista();
  });
  contenedor.querySelector('#filtros').addEventListener('change', (evento) => {
    filtro = evento.target.value;
    pintarLista();
  });
  contenedor.querySelector('#lista-casos').addEventListener('click', async (evento) => {
    const basura = evento.target.closest('[data-borrar-medias]');
    if (basura) {
      try {
        if (await borrarAMedias(requerimiento, basura.dataset.borrarMedias)) recargarDatos();
      } catch (error) {
        avisar(error.message, 'falla');
      }
      return;
    }
    const boton = evento.target.closest('[data-caso]');
    if (!boton) return;
    seleccionado = boton.dataset.caso;
    history.replaceState(null, '', `#/req/${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(seleccionado)}`);
    pintarLista();
    pintarDetalle();
  });
  contenedor.querySelector('#arreglo').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const arreglo = evento.target.elements.texto.value.trim();
    if (!arreglo) return;
    await conCarga(evento.target.querySelector('[type="submit"]'), 'Preparando a Claude…', async () => {
      try {
        await api('POST', '/api/automatizacion', { requerimiento, modulo: datos.modulos[0] ?? 'general', casos: [seleccionado], arreglo });
        location.hash = `#/automatizar/${encodeURIComponent(requerimiento)}`;
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
  });
  contenedor.addEventListener('click', async (evento) => {
    const automatizar = evento.target.closest('[data-automatizar]');
    if (automatizar) {
      await conCarga(automatizar, 'Preparando a Claude…', async () => {
        try {
          await api('POST', '/api/automatizacion', { requerimiento, modulo: datos.modulos[0] ?? 'general' });
        } catch (error) {
          if (error.estado !== 409) {
            avisar(error.message, 'falla');
            return;
          }
        }
        location.hash = `#/automatizar/${encodeURIComponent(requerimiento)}`;
      });
      return;
    }
    const ejecutar = evento.target.closest('[data-ejecutar]');
    if (ejecutar) {
      ejecutar.disabled = true;
      if (JSON.parse(sessionStorage.getItem('conexion') ?? 'null')?.ok === false) avisar('La última revisión de conexión falló. Si el sistema no abre, revisa la VPN.', 'falla');
      try {
        await api('POST', '/api/ejecutar', { tags: ejecutar.dataset.ejecutar, headless: localStorage.getItem('sinVentana') === 'true' });
        contenedor.querySelector('#vivo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        avisar(`Ejecutando ${ejecutar.dataset.ejecutar}`, 'info');
      } catch (error) {
        avisar(error.message, 'falla');
        ejecutar.disabled = false;
      }
    }
    const copiar = evento.target.closest('[data-copiar]');
    if (copiar) {
      await navigator.clipboard.writeText(copiar.dataset.copiar);
      avisar('Copiado. Pégalo en Claude.', 'ok');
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
