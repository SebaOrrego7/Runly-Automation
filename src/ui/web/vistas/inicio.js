import { api, avisar, conCarga, esc, ErrorApi, spinner, subirDocumento, subirExcel } from '../api.js';
import { activarDocumentos, campoDocumentos } from '../documentos.js';
import { conClaude, elegirAsistente } from '../asistente.js';
import { icono, pintarIconos } from '../iconos.js';
import { marcarPaso } from '../pasos.js';
import { iniciarRecorrido, recorridoVisto } from '../recorrido.js';

const CAMPOS = [
  ['id', 'ID del caso'],
  ['nombre', 'Nombre'],
  ['pasos', 'Pasos'],
  ['esperado', 'Resultado esperado'],
  ['datos', 'Datos de entrada'],
];

function cifra(nombreIcono, clase, valor, etiqueta) {
  return `<span class="cifra-chica ${clase}">${icono(nombreIcono)}<span class="numero">${valor}</span> ${etiqueta}</span>`;
}

function filaRequerimiento(requerimiento) {
  const estados = requerimiento.estados ?? {};
  const pasaron = estados['pasó'] ?? 0;
  const fallaron = estados['falló'] ?? 0;
  const porAutomatizar = (estados['falta automatizar'] ?? 0) + (estados['sin escenario'] ?? 0);
  const detalle = requerimiento.error
    ? `<span class="texto-falla">${esc(requerimiento.error)}</span>`
    : `<span class="cifras-chicas">${cifra('circle-check', 'ok', pasaron, 'pasaron')}${cifra('circle-x', 'falla', fallaron, 'fallaron')}${cifra('pencil', 'pendiente', porAutomatizar, 'por automatizar')}</span>`;
  const avance = requerimiento.total ? Math.round((pasaron / requerimiento.total) * 100) : 0;
  return `<li><a class="fila-req" href="#/req/${encodeURIComponent(requerimiento.nombre)}">
    <span class="chip chip-req">${esc(requerimiento.nombre)}</span>
    <span class="fila-req-texto"><strong>${esc(requerimiento.titulo || requerimiento.archivo || 'Sin Excel')}</strong>${detalle}</span>
    <span class="avance-req ${avance === 100 ? 'completo' : ''}">${pasaron} de ${requerimiento.total}</span>
    ${icono('arrow-right', 'flecha')}
  </a></li>`;
}

function zonaDeCarga() {
  return `<label class="zona-carga" id="zona-carga">
    <svg class="borde-animado" aria-hidden="true"><rect></rect></svg>
    <span class="zona-icono">${icono('file-up')}</span>
    <strong>Arrastra aquí el Excel de casos</strong>
    <span class="texto-suave">o <span class="enlace-falso">haz clic para elegirlo</span> · Excel, o PDF y Word (los lee Claude)</span>
    <input type="file" accept=".xlsx,.xlsm,.pdf,.docx,.csv,.md,.txt,.json,.html,.png,.jpg,.jpeg" id="archivo-excel" class="oculto-visual">
  </label>`;
}

function cargando(nombre, detalle) {
  return `<div class="zona-carga cargando" role="status">
    ${spinner('grande')}
    <strong>Leyendo ${esc(nombre)}…</strong>
    <span class="texto-suave">${esc(detalle)}</span>
  </div>`;
}

function formatoLeido(formato) {
  if (!formato) return 'leído por Claude';
  return formato.nuevo ? `formato nuevo «${formato.nombre}», guardado en tu equipo para la próxima vez` : `formato conocido: ${formato.nombre}`;
}

function previaDeCasos(resultado) {
  const filas = resultado.casos.map((caso) => {
    const pasos = (caso.pasos ?? '').split('\n').filter((linea) => linea.trim()).length;
    return `<li><span class="chip">${esc(caso.id)}</span><span class="fila-nombre">${esc(caso.nombre || 'Sin nombre')}</span><span class="texto-suave">${pasos} ${pasos === 1 ? 'paso' : 'pasos'}</span></li>`;
  }).join('');
  return `<p>Claude leyó el documento. Revisa que estén todos los casos y que los pasos tengan sentido; puedes corregirlos después.</p>
    <details class="previa-casos" open><summary>Casos encontrados (${resultado.casos.length})</summary><ul>${filas}</ul></details>`;
}

function opcionesDeColumnas(encabezados, elegida) {
  const opciones = encabezados.map(([letra, texto]) =>
    `<option value="${esc(letra)}" ${letra === elegida ? 'selected' : ''}>${esc(letra)} · ${esc(texto.slice(0, 40))}</option>`);
  return `<option value="">Sin columna</option>${opciones.join('')}`;
}

function confirmacion(resultado) {
  const documento = resultado.origen === 'documento';
  const campos = CAMPOS.map(([campo, etiqueta]) => `<label class="campo">${etiqueta}
    <select name="${campo}">${opcionesDeColumnas(resultado.encabezados, resultado.columnas[campo])}</select></label>`).join('');
  return `<section class="paso-centrado" aria-labelledby="titulo-confirmacion">
    <span class="sello-ok">${icono('check', 'trazo')}</span>
    <h1 id="titulo-confirmacion">Encontramos ${resultado.total} casos</h1>
    <p class="texto-suave">${esc(resultado.archivo)} · ${documento ? formatoLeido(resultado.formato) : `hoja "${esc(resultado.hoja)}"`} · requerimiento ${esc(resultado.requerimiento)}</p>
    <form class="tarjeta form-columnas" id="form-columnas">
      ${documento ? previaDeCasos(resultado) : `<p>Revisa que cada dato venga de la columna correcta. Normalmente ya está bien.</p>
      <div class="rejilla-campos">${campos}</div>`}
      ${!documento && resultado.urls?.length ? `<label class="campo">URL del sistema (sale del Excel)<select name="url">${resultado.urls.map((url) => `<option>${esc(url)}</option>`).join('')}<option value="">No cambiarla</option></select></label>` : ''}
      <label class="campo">Módulo (carpeta) donde se guardan las pruebas<input name="modulo" value="general" autocomplete="off"></label>
      ${campoDocumentos()}
      <div class="acciones acciones-paso">
        <a class="boton boton-volver boton-grande" href="#/">${icono('arrow-left')}Volver</a>
        <button class="boton" type="submit" value="revisar">Revisar uno por uno</button>
        ${conClaude()
          ? `<button class="boton" type="submit" value="todos">Crear las ${resultado.total} pruebas</button>
        <button class="boton boton-primario boton-grande" type="submit" value="claude">${icono('sparkles')}Automatizar con Claude</button>`
          : `<button class="boton boton-primario boton-grande" type="submit" value="todos">Crear las ${resultado.total} pruebas${icono('arrow-right')}</button>`}
      </div>
    </form>
  </section>`;
}

function pedidoDeRequerimiento(archivo) {
  return `<section class="tarjeta pedido-req" aria-labelledby="titulo-pedido">
    <h2 id="titulo-pedido">¿De qué requerimiento es ${esc(archivo.name)}?</h2>
    <p class="texto-suave">El nombre del archivo no trae un código como R100.</p>
    <form class="fila-form" id="form-requerimiento">
      <label class="campo">Código del requerimiento
        <input name="requerimiento" required pattern="[Rr]\\d+" placeholder="R100" autocomplete="off"></label>
      <button class="boton boton-primario" type="submit">${icono('upload')}Subir</button>
    </form>
    <div class="acciones acciones-paso"><button class="boton boton-volver boton-grande" type="button" id="volver-zona">${icono('arrow-left')}Volver</button></div>
  </section>`;
}

export async function vistaInicio(contenedor, parametros = new URLSearchParams()) {
  contenedor.innerHTML = `    <section class="paso-centrado" aria-labelledby="titulo-inicio">
      <h1 id="titulo-inicio">Empecemos por el Excel de casos</h1>
      <p class="texto-suave">Súbelo y te guiamos paso a paso hasta ejecutar las pruebas con su evidencia.</p>
      <div id="paso-carga" class="paso-carga">${zonaDeCarga()}</div>
      <ol class="camino-resultado" aria-label="Qué obtienes">
        <li>${icono('file-spreadsheet')}Tu Excel de casos</li><li class="separador-camino" aria-hidden="true">${icono('arrow-right')}</li>
        <li>${icono('list-checks')}Pruebas en Dado / Cuando / Entonces</li><li class="separador-camino" aria-hidden="true">${icono('arrow-right')}</li>
        <li>${icono('file-text')}PDF con una captura por paso</li>
      </ol>
      ${recorridoVisto() ? '' : `<button class="enlace-boton primera-vez" type="button" id="ver-recorrido">${icono('route')}¿Primera vez? Mira el recorrido de 1 minuto</button>`}
      ${conClaude() ? '' : `<button class="enlace-boton primera-vez" type="button" id="usar-claude">${icono('sparkles')}¿Quieres que Claude automatice los casos? Actívalo aquí</button>`}
    </section>
    <section class="recientes" id="recientes" aria-labelledby="titulo-recientes" hidden>
      <h2 id="titulo-recientes">${icono('history')}O sigue con uno que ya empezaste</h2>
      <ul class="lista-req" id="lista-req"></ul>
    </section>`;
  const pasoCarga = contenedor.querySelector('#paso-carga');
  const tituloInicio = contenedor.querySelector('#titulo-inicio');
  const textoInicio = tituloInicio.nextElementSibling;
  contenedor.querySelector('#ver-recorrido')?.addEventListener('click', (evento) => {
    evento.currentTarget.remove();
    iniciarRecorrido();
  });
  contenedor.querySelector('#usar-claude')?.addEventListener('click', async () => {
    await elegirAsistente();
    document.getElementById('modo-actual').textContent = conClaude() ? 'Con Claude' : 'Sin asistente';
    await vistaInicio(contenedor, parametros);
  });

  async function cargarLista() {
    try {
      const { requerimientos } = await api('GET', '/api/requerimientos');
      contenedor.querySelector('#lista-req').innerHTML = requerimientos.map(filaRequerimiento).join('');
      contenedor.querySelector('#recientes').hidden = requerimientos.length === 0;
    } catch (error) {
      contenedor.querySelector('#recientes').hidden = false;
      contenedor.querySelector('#lista-req').innerHTML = `<li class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudieron leer tus requerimientos</strong><p>${esc(error.message)}</p><button class="boton" type="button" id="reintentar-lista">${icono('refresh-cw')}Reintentar</button></div></li>`;
      contenedor.querySelector('#reintentar-lista').addEventListener('click', cargarLista);
    }
    pintarIconos(contenedor);
  }

  function mostrarConfirmacion(resultado) {
    marcarPaso(2);
    contenedor.innerHTML = confirmacion(resultado);
    pintarIconos(contenedor);
    activarDocumentos(contenedor, resultado.requerimiento);
    contenedor.querySelector('#form-columnas').addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const { modulo, url, ...columnas } = Object.fromEntries(new FormData(evento.target));
      const boton = evento.submitter;
      try {
        let destino = `#/req/${encodeURIComponent(resultado.requerimiento)}`;
        await conCarga(boton, boton.value === 'todos' ? 'Creando pruebas…' : boton.value === 'claude' ? 'Preparando a Claude…' : 'Guardando…', async () => {
          const ruta = `/api/requerimientos/${encodeURIComponent(resultado.requerimiento)}`;
          await api('PUT', `${ruta}/columnas`, columnas);
          if (url) await api('PUT', '/api/url-del-sistema', { url });
          if (boton.value === 'todos') {
            const { creados } = await api('POST', `${ruta}/escenarios`, { modulo });
            avisar(`Se crearon ${creados.length} pruebas en el módulo ${modulo || 'general'}`, 'ok');
          }
          if (boton.value === 'claude') {
            await api('POST', '/api/automatizacion', { requerimiento: resultado.requerimiento, modulo });
            destino = `#/automatizar/${encodeURIComponent(resultado.requerimiento)}`;
          }
        });
        location.hash = destino;
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
    contenedor.querySelector('.boton-grande').focus();
  }

  function mostrarZona(error) {
    pasoCarga.innerHTML = `${error ? `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudo subir el Excel</strong><p>${esc(error)}</p></div></div>` : ''}${zonaDeCarga()}${barraVolver()}`;
    conectarZona();
    pintarIconos(pasoCarga);
  }

  async function subir(archivo, requerimiento) {
    const esExcel = /\.(xlsx|xlsm)$/i.test(archivo.name);
    if (!esExcel && !conClaude()) {
      mostrarZona('Este formato lo lee Claude. Actívalo con el enlace de abajo y vuelve a soltar el archivo, o súbelo como Excel.');
      return;
    }
    pasoCarga.innerHTML = cargando(archivo.name, esExcel ? 'Buscando la tabla de casos y sus columnas…' : 'Claude está leyendo el documento y buscando los casos. Puede tardar un minuto.');
    pintarIconos(pasoCarga);
    let temporizador = null;
    if (!esExcel) {
      const reloj = document.createElement('span');
      reloj.className = 'texto-suave';
      pasoCarga.querySelector('.zona-carga').append(reloj);
      const inicio = Date.now();
      temporizador = setInterval(() => { reloj.textContent = `${Math.round((Date.now() - inicio) / 1000)} s`; }, 1000);
    }
    try {
      const resultado = esExcel ? await subirExcel(archivo, requerimiento) : await subirDocumento(archivo, requerimiento);
      avisar(`${esExcel ? 'Excel' : 'Documento'} guardado en planillas/${resultado.requerimiento}`, 'ok');
      clearInterval(temporizador);
      mostrarConfirmacion(resultado);
    } catch (error) {
      clearInterval(temporizador);
      if (!(error instanceof ErrorApi && error.datos?.pideRequerimiento)) {
        mostrarZona(error.message);
        return;
      }
      pasoCarga.innerHTML = pedidoDeRequerimiento(archivo);
      pintarIconos(pasoCarga);
      pasoCarga.querySelector('#form-requerimiento').addEventListener('submit', (evento) => {
        evento.preventDefault();
        subir(archivo, new FormData(evento.target).get('requerimiento').toUpperCase());
      });
      pasoCarga.querySelector('input').focus();
    }
  }

  function conectarZona() {
    const zona = pasoCarga.querySelector('#zona-carga');
    const entrada = pasoCarga.querySelector('#archivo-excel');
    entrada.addEventListener('change', () => entrada.files[0] && subir(entrada.files[0]));
    zona.addEventListener('dragover', (evento) => {
      evento.preventDefault();
      zona.classList.add('arrastrando');
    });
    zona.addEventListener('dragleave', () => zona.classList.remove('arrastrando'));
    zona.addEventListener('drop', (evento) => {
      evento.preventDefault();
      zona.classList.remove('arrastrando');
      const archivo = evento.dataTransfer.files[0];
      if (archivo) subir(archivo);
    });
  }

  pasoCarga.addEventListener('click', (evento) => {
    if (evento.target.closest('#volver-zona')) mostrarZona();
  });

  const confirmar = parametros.get('confirmar');
  if (confirmar) {
    const lectura = await api('GET', `/api/requerimientos/${encodeURIComponent(confirmar)}/casos`);
    mostrarConfirmacion({ ...lectura, requerimiento: confirmar, total: lectura.casos.length, origen: lectura.encabezados?.length ? undefined : 'documento' });
    return null;
  }
  conectarZona();
  await cargarLista();
  return null;
}
