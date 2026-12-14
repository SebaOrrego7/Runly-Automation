import { api, avisar, conCarga, esc, spinner, subirDocumento, subirExcel } from '../api.js';
import { activarDocumentos, agregarApoyo, campoDocumentos } from '../documentos.js';
import { conClaude, elegirAsistente } from '../asistente.js';
import { activarReglas, campoReglas } from '../reglas.js';
import { icono, pintarIconos } from '../iconos.js';
import { esExistente, proyecto } from '../proyecto.js';
import { activarPrevia, campoPrevia } from '../previa.js';
import { marcarPaso, ultimoRequerimiento } from '../pasos.js';
import { iniciarRecorrido, recorridoVisto } from '../recorrido.js';
import { moduloSugerido } from '../nombres.js';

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

const CLAVE_OCULTOS = 'planesOcultos';

function planesOcultos() {
  return new Set(JSON.parse(localStorage.getItem(CLAVE_OCULTOS) ?? '[]'));
}

function filaRequerimiento(requerimiento, oculto = false) {
  const estados = requerimiento.estados ?? {};
  const pasaron = estados['pasó'] ?? 0;
  const fallaron = estados['falló'] ?? 0;
  const porAutomatizar = (estados['falta automatizar'] ?? 0) + (estados['sin escenario'] ?? 0);
  const detalle = requerimiento.error
    ? `<span class="texto-falla">${esc(requerimiento.error)}</span>`
    : `<span class="cifras-chicas">${cifra('circle-check', 'ok', pasaron, 'pasaron')}${cifra('circle-x', 'falla', fallaron, 'fallaron')}${cifra('pencil', 'pendiente', porAutomatizar, 'por automatizar')}</span>`;
  const avance = requerimiento.total ? Math.round((pasaron / requerimiento.total) * 100) : 0;
  return `<li class="${oculto ? 'oculto-plan' : ''}"><a class="fila-req" href="#/automatizar/${encodeURIComponent(requerimiento.nombre)}">
    <span class="chip chip-req" title="${esc(requerimiento.nombre)}">${esc(requerimiento.nombre)}</span>
    <span class="fila-req-texto"><strong>${esc(requerimiento.titulo || requerimiento.archivo || 'Sin Excel')}</strong>${detalle}</span>
    <span class="avance-req ${avance === 100 ? 'completo' : ''}">${pasaron} de ${requerimiento.total}</span>
    <span class="segmentos-req" role="img" aria-label="${pasaron} pasaron, ${fallaron} fallaron, ${porAutomatizar} por automatizar">${[['ok', pasaron], ['falla', fallaron], ['pend', Math.max(0, requerimiento.total - pasaron - fallaron)]].map(([clase, n]) => n ? `<i class="seg-${clase}" style="flex-grow:${n}"></i>` : '').join('')}</span>
    <span class="continuar-req">Continuar${icono('arrow-right', 'flecha')}</span>
  </a><button class="boton-icono" type="button" data-plan="${esc(requerimiento.nombre)}" aria-label="${oculto ? 'Volver a mostrar' : 'Quitar de la lista'}" title="${oculto ? 'Volver a mostrar' : 'Quitar de la lista'}">${icono(oculto ? 'plus' : 'x')}</button></li>`;
}

function zonaDeCarga() {
  return `<label class="zona-carga" id="zona-carga">
    <svg class="borde-animado" aria-hidden="true"><rect></rect></svg>
    <span class="zona-icono">${icono('file-up')}</span>
    <strong>Arrastra aquí el Excel de casos y tus documentos</strong>
    <span class="texto-suave">o <span class="enlace-falso">haz clic para elegirlo</span> · Excel o CSV, o PDF y Word (los lee Claude)</span>
    <span class="boton boton-primario boton-grande zona-boton">Elegir archivo</span>
    <input type="file" accept=".xlsx,.xlsm,.pdf,.docx,.csv,.md,.txt,.json,.html,.png,.jpg,.jpeg" id="archivo-excel" class="oculto-visual" multiple>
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

const paraAutomatizar = (cambios) => [...cambios?.nuevos ?? [], ...cambios?.modificados ?? []];

function resumenDeCambios(cambios) {
  if (!cambios) return '';
  const grupos = [['Nuevos', cambios.nuevos], ['Modificados', cambios.modificados], ['Eliminados', cambios.eliminados]].filter(([, ids]) => ids.length);
  const pendientes = paraAutomatizar(cambios).length;
  return `<div class="cambios-plan" role="status"><strong>${grupos.length ? 'Cambios desde la versión anterior' : 'Sin cambios desde la versión anterior'}</strong>
    ${grupos.map(([nombre, ids]) => `<p>${nombre} (${ids.length}): ${esc(ids.slice(0, 12).join(', '))}${ids.length > 12 ? '…' : ''}</p>`).join('')}
    ${pendientes && !esExistente() && conClaude() ? `<label><input type="checkbox" name="soloCambios" checked>Automatizar solo los ${pendientes} nuevos o modificados</label>` : ''}</div>`;
}

function confirmacion(resultado) {
  const documento = resultado.origen === 'documento';
  const campos = CAMPOS.map(([campo, etiqueta]) => `<label class="campo">${etiqueta}
    <select name="${campo}">${opcionesDeColumnas(resultado.encabezados ?? [], resultado.columnas?.[campo])}</select></label>`).join('');
  return `<section class="paso-centrado" aria-labelledby="titulo-confirmacion">
    <h1 id="titulo-confirmacion">Encontramos ${resultado.total} casos</h1>
    <p class="texto-suave">${esc(resultado.archivo)} · ${documento ? formatoLeido(resultado.formato) : `hoja "${esc(resultado.hoja)}"`} · plan ${esc(resultado.requerimiento)}</p>
    <form class="tarjeta form-columnas" id="form-columnas">
      ${resumenDeCambios(resultado.cambios)}
      ${documento ? previaDeCasos(resultado) : `<p>Revisa que cada dato venga de la columna correcta. Normalmente ya está bien.</p>
      <div class="rejilla-campos">${campos}
        <label class="campo">Fila del primer caso<input name="filaInicio" type="number" min="1" inputmode="numeric" placeholder="Se detecta sola" value="${esc(resultado.columnas?.filaInicio ?? '')}"></label></div>
      ${campoPrevia()}`}
      <label class="campo">Dirección del sistema a probar<input name="url" type="url" list="urls-del-plan" placeholder="https://…" autocomplete="off"></label>
      <datalist id="urls-del-plan">${(resultado.urls ?? []).map((url) => `<option value="${esc(url)}">`).join('')}</datalist>
      ${esExistente() ? '<p class="texto-suave">Claude escribirá las pruebas siguiendo la estructura de tu proyecto.</p>' : `<label class="campo">Módulo (carpeta) donde se guardan las pruebas<input name="modulo" value="${esc(moduloSugerido(resultado.archivo, resultado.requerimiento))}" autocomplete="off"></label>`}
      ${!documento ? `<p class="aviso-sin-esperado" role="status" ${resultado.columnas?.esperado ? 'hidden' : ''}>${icono('triangle-alert')}No encontré una columna de resultado esperado. Sin ella una prueba puede pasar sin comprobar nada: elígela arriba o escribe abajo qué debe verse.</p>` : ''}
      ${campoDocumentos()}
      <div id="reglas-confirmacion"></div>
      <label class="nota-plan">¿Algo que Claude deba saber? (opcional)<textarea name="nota" rows="3" placeholder="Cómo se entra, qué datos usar, qué debe verse al final"></textarea></label>
      <p class="cuenta-plan" id="cuenta-plan" hidden></p>
      <div class="acciones acciones-paso">
        <a class="boton boton-volver" href="#/">${icono('arrow-left')}Volver</a>
        ${esExistente() || conClaude() ? '' : '<button class="boton boton-fantasma" type="submit" value="revisar">Revisar uno por uno</button>'}
        ${esExistente()
          ? `<button class="boton boton-primario boton-grande" type="submit" value="${conClaude() ? 'claude' : 'elegir'}">${conClaude() ? 'Automatizar con Claude' : 'Ver los casos'}</button>`
          : conClaude()
          ? `<button class="boton" type="submit" value="todos">Crear las ${resultado.total} pruebas</button>
        <button class="boton boton-primario boton-grande" type="submit" value="claude">Automatizar con Claude</button>`
          : `<button class="boton" type="submit" value="claude">Automatizar con Claude</button>
        <button class="boton boton-primario boton-grande" type="submit" value="todos">Crear las ${resultado.total} pruebas${icono('arrow-right')}</button>`}
      </div>
    </form>
  </section>`;
}

export async function vistaInicio(contenedor, parametros = new URLSearchParams()) {
  contenedor.innerHTML = `<div class="inicio"><div class="inicio-principal"><section class="paso-centrado" aria-labelledby="titulo-inicio">
      <h1 id="titulo-inicio">Empecemos por el Excel de casos</h1>
      <p class="texto-suave">Súbelo y te guiamos paso a paso hasta ejecutar las pruebas con su evidencia.</p>
      <p class="carpeta-actual">${icono('folder-open')}<code title="${esc(proyecto()?.ruta ?? '')}"><bdi>${esc(proyecto()?.ruta ?? '')}</bdi></code><a href="#/proyecto">Cambiar</a></p>
      <div id="paso-carga" class="paso-carga">${zonaDeCarga()}</div>
      <ol class="camino-resultado" aria-label="Qué obtienes">
        <li><span class="mini mini-tabla" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="camino-texto"><b class="camino-n">1</b>${icono('file-spreadsheet')}Tu Excel de casos</span></li>
        <li><span class="mini mini-gherkin" aria-hidden="true"><i class="g-sec">Escenario</i><i class="g-paso">Dado que…</i><i class="g-paso">Cuando…</i><i class="g-paso">Entonces…</i></span><span class="camino-texto"><b class="camino-n">2</b>${icono('list-checks')}${esExistente() ? 'Pruebas con tu estructura' : 'Pruebas en Dado / Cuando / Entonces'}</span></li>
        <li><span class="mini mini-hojas" aria-hidden="true"><i></i><i></i></span><span class="camino-texto"><b class="camino-n">3</b>${icono('file-text')}${esExistente() ? 'Reporte de Playwright' : 'PDF con una captura por paso'}</span></li>
      </ol>
    </section></div>
    <aside class="inicio-lateral">
    <section class="recientes" id="recientes" aria-labelledby="titulo-recientes" hidden>
      <div class="cabeza-recientes">
        <h2 id="titulo-recientes"><button type="button" class="titulo-plegable" id="plegar-recientes" data-ver disabled>${icono('history')}O sigue con uno que ya empezaste<span class="flecha-recientes">${icono('chevron-down')}</span></button></h2>
        <button type="button" class="boton ojo-quitados" id="ver-quitados" data-ver hidden></button>
      </div>
      <ul class="lista-req" id="lista-req"></ul>
      <div class="pie-historial" id="pie-historial"></div>
    </section>
    <div class="ayudas-inicio">
      ${recorridoVisto() ? '' : `<button class="enlace-boton primera-vez" type="button" id="ver-recorrido">${icono('route')}¿Primera vez? Mira el recorrido de 1 minuto</button>`}
      ${conClaude() ? '' : `<button class="enlace-boton primera-vez" type="button" id="usar-claude">${icono('sparkles')}¿Quieres que Claude automatice los casos? Actívalo aquí</button>`}
    </div>
    </aside></div>`;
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

  function mostrarSubido(plan) {
    if (!plan || parametros.get('nuevo') || !pasoCarga.querySelector('#zona-carga')) return;
    const destino = `#/automatizar/${encodeURIComponent(plan.nombre)}`;
    tituloInicio.textContent = 'Tu Excel de casos';
    textoInicio.textContent = 'Es el que estás usando. Sigue con él o sube otro.';
    contenedor.querySelector('.camino-resultado').hidden = true;
    pasoCarga.innerHTML = `<div class="tarjeta excel-subido">
      <span class="zona-icono">${icono('file-spreadsheet')}</span>
      <div><strong>${esc(plan.archivo || plan.titulo || plan.nombre)}</strong><span class="texto-suave">${plan.total} ${plan.total === 1 ? 'caso' : 'casos'} · plan ${esc(plan.nombre)}</span></div>
      <div class="acciones">
        <a class="boton boton-grande" href="#/?nuevo=1">${icono('file-up')}Subir otro</a>
        <a class="boton boton-primario boton-grande" href="${destino}">Seguir con este${icono('arrow-right')}</a>
      </div>
    </div>`;
    pintarIconos(pasoCarga);
  }

  async function cargarLista() {
    try {
      const { requerimientos } = await api('GET', '/api/requerimientos');
      let verOcultos = false;
      const lista = contenedor.querySelector('#lista-req');
      const pie = contenedor.querySelector('#pie-historial');
      const pintarHistorial = () => {
        const ocultos = planesOcultos();
        const visibles = requerimientos.filter((item) => !ocultos.has(item.nombre));
        const escondidos = requerimientos.filter((item) => ocultos.has(item.nombre));
        lista.innerHTML = [...visibles.map((item) => filaRequerimiento(item)), ...(verOcultos ? escondidos.map((item) => filaRequerimiento(item, true)) : [])].join('');
        const titulo = contenedor.querySelector('#plegar-recientes');
        const ojo = contenedor.querySelector('#ver-quitados');
        titulo.disabled = !escondidos.length;
        ojo.hidden = !escondidos.length;
        titulo.setAttribute('aria-expanded', String(verOcultos || visibles.length > 0));
        ojo.setAttribute('aria-pressed', String(verOcultos));
        ojo.innerHTML = `${icono(verOcultos ? 'eye-off' : 'eye')}${verOcultos ? 'Esconder' : `Ver quitados (${escondidos.length})`}`;
        titulo.classList.toggle('abierto', verOcultos);
        pie.innerHTML = visibles.length > 1 ? '<button class="enlace-boton" type="button" data-limpiar>Limpiar la lista</button>' : '';
        pintarIconos(contenedor.querySelector('.cabeza-recientes'));
        pintarIconos(lista);
      };
      contenedor.querySelector('#recientes').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        const ocultos = planesOcultos();
        if (boton.dataset.ver !== undefined) verOcultos = !verOcultos;
        else if (boton.dataset.limpiar !== undefined) requerimientos.forEach((item) => ocultos.add(item.nombre));
        else if (boton.dataset.plan) {
          if (!ocultos.delete(boton.dataset.plan)) ocultos.add(boton.dataset.plan);
        } else return;
        localStorage.setItem(CLAVE_OCULTOS, JSON.stringify([...ocultos]));
        pintarHistorial();
      });
      pintarHistorial();
      contenedor.querySelector('#recientes').hidden = requerimientos.length === 0;
      mostrarSubido(requerimientos.find((item) => item.nombre === ultimoRequerimiento() && !item.error));
    } catch (error) {
      contenedor.querySelector('#recientes').hidden = false;
      contenedor.querySelector('#lista-req').innerHTML = `<li class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudieron leer tus requerimientos</strong><p>${esc(error.message)}</p><button class="boton" type="button" id="reintentar-lista">${icono('refresh-cw')}Reintentar</button></div></li>`;
      contenedor.querySelector('#reintentar-lista').addEventListener('click', cargarLista);
    }
    pintarIconos(contenedor);
  }

  async function mostrarReglas() {
    const hueco = contenedor.querySelector('#reglas-confirmacion');
    try {
      const reglas = await api('GET', '/api/reglas');
      hueco.innerHTML = campoReglas(reglas);
      pintarIconos(hueco);
      activarReglas(hueco, reglas);
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  async function mostrarCuenta() {
    const linea = contenedor.querySelector('#cuenta-plan');
    const estado = await api('GET', '/api/asistente').catch(() => null);
    if (!linea || !estado) return;
    linea.hidden = false;
    const texto = estado.sesion ? `Claude conectado${estado.cuenta ? ` como <strong>${esc(estado.cuenta)}</strong>` : ''}` : 'Claude sin sesión iniciada';
    linea.innerHTML = `${icono(estado.sesion ? 'circle-check' : 'circle-dashed')}<span>${texto}</span><button type="button" class="enlace-boton">${estado.sesion ? 'Cambiar de cuenta' : 'Iniciar sesión'}</button>`;
    linea.querySelector('button').addEventListener('click', async () => {
      await elegirAsistente({ cuenta: true });
      document.getElementById('modo-actual').textContent = conClaude() ? 'Con Claude' : 'Sin asistente';
      await mostrarCuenta();
    });
  }

  function mostrarConfirmacion(resultado) {
    localStorage.setItem('ultimoRequerimiento', resultado.requerimiento);
    marcarPaso(2);
    contenedor.innerHTML = confirmacion(resultado);
    pintarIconos(contenedor);
    activarDocumentos(contenedor, resultado.requerimiento);
    void mostrarReglas();
    void mostrarCuenta();
    const campoUrl = contenedor.querySelector('[name="url"]');
    void api('GET', '/api/url-del-sistema').then(({ url }) => {
      campoUrl.value ||= resultado.urls?.[0] ?? url;
      campoUrl.required = !url;
    }).catch(() => {});
    contenedor.querySelector('#form-columnas').addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const { modulo, url, nota, soloCambios, ...columnas } = Object.fromEntries(new FormData(evento.target));
      const boton = evento.submitter;
      let accion = boton.value;
      if (accion === 'claude' && !conClaude()) {
        const eleccion = await elegirAsistente();
        if (!eleccion) return;
        if (eleccion === 'manual') accion = 'revisar';
      }
      if (nota?.trim()) await agregarApoyo(new File([nota.trim()], 'nota-del-plan.txt'), resultado.requerimiento);
      try {
        let destino = `#/automatizar/${encodeURIComponent(resultado.requerimiento)}`;
        await conCarga(boton, accion === 'todos' ? 'Creando pruebas…' : accion === 'claude' ? 'Preparando a Claude…' : 'Guardando…', async () => {
          const ruta = `/api/requerimientos/${encodeURIComponent(resultado.requerimiento)}`;
          await api('PUT', `${ruta}/columnas`, columnas);
          if (url) await api('PUT', '/api/url-del-sistema', { url });
          if (accion === 'todos') {
            const { creados } = await api('POST', `${ruta}/escenarios`, { modulo });
            avisar(`Se crearon ${creados.length} pruebas en el módulo ${modulo || 'general'}`, 'ok');
          }
          if (accion === 'claude' && esExistente()) destino += '?elegir=1';
          else if (accion === 'claude') {
            await api('POST', '/api/automatizacion', { requerimiento: resultado.requerimiento, modulo, casos: soloCambios ? paraAutomatizar(resultado.cambios) : undefined });
            destino = `#/automatizar/${encodeURIComponent(resultado.requerimiento)}`;
          }
        });
        location.hash = destino;
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
    if (resultado.origen !== 'documento') activarPrevia(contenedor, resultado.requerimiento, mostrarConfirmacion);
  }

  function mostrarZona(error) {
    pasoCarga.innerHTML = `${error ? `<div class="tarjeta tarjeta-error" role="alert">${icono('triangle-alert')}<div><strong>No se pudo subir el archivo</strong><p>${esc(error)}</p></div></div>` : ''}${zonaDeCarga()}`;
    conectarZona();
    pintarIconos(pasoCarga);
  }

  async function subir(archivo) {
    const esExcel = /\.(xlsx|xlsm|csv)$/i.test(archivo.name);
    if (!esExcel && !conClaude() && (await elegirAsistente()) !== 'claude') {
      mostrarZona('Sin Claude solo puedo leer Excel o CSV. Guarda el plan en uno de esos formatos.');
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
      const resultado = esExcel ? await subirExcel(archivo) : await subirDocumento(archivo);
      avisar(`${esExcel ? 'Excel' : 'Documento'} guardado en planillas/${resultado.requerimiento}`, 'ok');
      clearInterval(temporizador);
      mostrarConfirmacion(resultado);
      return resultado.requerimiento;
    } catch (error) {
      clearInterval(temporizador);
      mostrarZona(error.message);
    }
  }

  async function subirVarios(archivos) {
    const principal = archivos.find((archivo) => /\.(xlsx|xlsm)$/i.test(archivo.name)) ?? archivos.find((archivo) => /\.csv$/i.test(archivo.name)) ?? archivos[0];
    const requerimiento = await subir(principal);
    const apoyos = archivos.filter((archivo) => archivo !== principal);
    if (!requerimiento || !apoyos.length) return;
    try {
      for (const apoyo of apoyos) await agregarApoyo(apoyo, requerimiento);
      avisar(`${apoyos.length} ${apoyos.length === 1 ? 'documento de apoyo guardado' : 'documentos de apoyo guardados'}`, 'ok');
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  function conectarZona() {
    const zona = pasoCarga.querySelector('#zona-carga');
    const entrada = pasoCarga.querySelector('#archivo-excel');
    entrada.addEventListener('change', () => entrada.files[0] && subirVarios([...entrada.files]));
    zona.addEventListener('dragover', (evento) => {
      evento.preventDefault();
      zona.classList.add('arrastrando');
    });
    zona.addEventListener('dragleave', () => zona.classList.remove('arrastrando'));
    zona.addEventListener('drop', (evento) => {
      evento.preventDefault();
      zona.classList.remove('arrastrando');
      if (evento.dataTransfer.files.length) subirVarios([...evento.dataTransfer.files]);
    });
  }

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
