import { api, avisar, esc, spinner } from '../api.js';
import { conectarEditorGherkin, editorGherkin } from '../gherkin.js';
import { icono, pintarIconos } from '../iconos.js';
import { vivo } from '../vivo.js';

const PALABRAS = [['Given', 'Dado'], ['When', 'Cuando'], ['Then', 'Entonces'], ['And', 'Y'], ['But', 'Pero']];

function camelCase(texto) {
  const palabras = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  return palabras.map((palabra, indice) => indice === 0 ? palabra.toLowerCase() : palabra[0].toUpperCase() + palabra.slice(1).toLowerCase()).join('');
}

function plantillaFeature(nombre, modulo, requerimiento) {
  const tags = `@${capitalizar(modulo)} @${requerimiento}`;
  return `Feature: ${nombre}

  #npm test -- --tags "@${capitalizar(modulo)}"
  ${tags}
  Scenario: ${nombre}

    Given Voy a la página "/"
    When Hago clic en "Nombre del botón"
    Then Veo el texto "Lo que se debe ver"
`;
}

function capitalizar(texto) {
  return texto ? texto[0].toUpperCase() + texto.slice(1) : texto;
}

function selectorPalabra(palabra) {
  return `<select class="palabra-paso" data-campo="palabra" aria-label="Tipo de paso">${PALABRAS.map(([valor, etiqueta]) =>
    `<option value="${valor}" ${valor === palabra ? 'selected' : ''}>${etiqueta}</option>`).join('')}</select>`;
}

function filaPaso(paso, indice, sinDefinir, grupo) {
  const falta = sinDefinir.has(paso.texto);
  return `<li class="paso-editable ${falta ? 'paso-falta' : ''}" data-grupo="${grupo}" data-indice="${indice}">
    <span class="numero-paso">${indice + 1}</span>
    ${selectorPalabra(paso.palabra)}
    <input class="texto-paso" data-campo="texto" list="catalogo-pasos" value="${esc(paso.texto)}" aria-label="Paso ${indice + 1}" autocomplete="off">
    ${falta ? `<span class="chip chip-pendiente">${icono('pencil')}Falta automatizar</span>` : `<span class="chip chip-ok">${icono('check')}Listo</span>`}
    <span class="acciones-paso">
      <button type="button" class="boton-icono" data-accion="subir" aria-label="Subir paso">${icono('arrow-up')}</button>
      <button type="button" class="boton-icono" data-accion="bajar" aria-label="Bajar paso">${icono('arrow-down')}</button>
      <button type="button" class="boton-icono" data-accion="quitar" aria-label="Quitar paso">${icono('trash-2')}</button>
    </span>
  </li>`;
}

function tablaEjemplos(ejemplos, indiceEscenario) {
  if (!ejemplos) return '';
  const cabeza = ejemplos.encabezados.map((encabezado, columna) =>
    `<th><input value="${esc(encabezado)}" data-ejemplo="cabeza" data-columna="${columna}" aria-label="Columna ${columna + 1}"></th>`).join('');
  const filas = ejemplos.filas.map((fila, numero) => `<tr>${fila.map((valor, columna) =>
    `<td><input value="${esc(valor)}" data-ejemplo="celda" data-fila="${numero}" data-columna="${columna}" aria-label="Fila ${numero + 1}, ${esc(ejemplos.encabezados[columna] ?? '')}"></td>`).join('')}
    <td><button type="button" class="boton-icono" data-accion="quitar-fila" data-fila="${numero}" aria-label="Quitar fila">${icono('trash-2')}</button></td></tr>`).join('');
  return `<div class="ejemplos" data-escenario="${indiceEscenario}"><h3>Ejemplos</h3>
    <div class="tabla-desplazable"><table><thead><tr>${cabeza}<th></th></tr></thead><tbody>${filas}</tbody></table></div>
    <button type="button" class="boton boton-fantasma" data-accion="agregar-fila">${icono('plus')}Agregar fila</button></div>`;
}

function editorPorPasos(feature, sinDefinir) {
  const antecedentes = feature.antecedentes?.length
    ? `<section class="tarjeta bloque-pasos"><h2>Antes de cada escenario</h2>
        <ol class="lista-pasos">${feature.antecedentes.map((paso, indice) => filaPaso(paso, indice, sinDefinir, 'antecedentes')).join('')}</ol></section>`
    : '';
  const escenarios = feature.escenarios.map((escenario, indiceEscenario) => `<section class="tarjeta bloque-pasos" data-escenario="${indiceEscenario}">
      <label class="campo">Nombre del escenario<input data-escenario-campo="nombre" value="${esc(escenario.nombre)}"></label>
      <label class="campo">Tags<input data-escenario-campo="tags" value="${esc(escenario.tags.join(' '))}" spellcheck="false"></label>
      <ol class="lista-pasos">${escenario.pasos.map((paso, indice) => filaPaso(paso, indice, sinDefinir, `e${indiceEscenario}`)).join('')}</ol>
      <button type="button" class="boton boton-fantasma" data-accion="agregar-paso">${icono('plus')}Agregar paso</button>
      ${tablaEjemplos(escenario.ejemplos, indiceEscenario)}
    </section>`).join('');
  return `<section class="tarjeta"><label class="campo">Nombre del feature<input id="nombre-feature" value="${esc(feature.nombre)}"></label></section>${antecedentes}${escenarios}`;
}

function listaParaElegir(datos, requerimiento) {
  const features = [...new Map(datos.casos.flatMap((caso) => caso.escenarios).map((escenario) => [escenario.rutaFeature, escenario])).values()];
  const sinEscenario = datos.casos.filter((caso) => caso.estado === 'sin escenario');
  const enlaceReq = encodeURIComponent(requerimiento);
  return `<header class="cabecera-vista"><div><span class="chip chip-req">${esc(requerimiento)}</span><h1>Editor</h1>
      <p class="texto-suave">Abre un escenario guardado o crea uno desde un caso del Excel.</p></div></header>
    <div class="rejilla-dos">
      <section class="tarjeta"><h2>Escenarios guardados</h2>${features.length ? `<ul class="lista-simple">${features.map((escenario) =>
        `<li><a href="#/req/${enlaceReq}/editor?ruta=${encodeURIComponent(`src/features/${escenario.rutaFeature}`)}">${icono('file-text')}${esc(escenario.rutaFeature)}</a></li>`).join('')}</ul>`
        : '<p class="texto-suave">Todavía no hay escenarios de este requerimiento.</p>'}</section>
      <form class="tarjeta tarjeta-nuevo-feature" id="form-feature-nuevo">
        <h2>${icono('file-text')}Escribir un feature nuevo</h2>
        <p class="texto-suave">Para escribir Gherkin desde cero, con colores y autocompletado de pasos.</p>
        <div class="rejilla-campos">
          <label class="campo">Nombre<input name="nombre" required placeholder="Consultar historial de cargas" autocomplete="off"></label>
          <label class="campo">Módulo<input name="modulo" required pattern="[A-Za-z][A-Za-z0-9]*" placeholder="cargaDocumento" spellcheck="false" autocomplete="off"></label>
        </div>
        <button class="boton boton-primario" type="submit">${icono('pencil')}Empezar a escribir</button>
      </form>
      <section class="tarjeta"><h2>Casos sin escenario</h2>${sinEscenario.length ? `<ul class="lista-simple">${sinEscenario.map((caso) =>
        `<li><a href="#/req/${enlaceReq}/editor?caso=${encodeURIComponent(caso.id)}">${icono('plus')}<span class="codigo">${esc(caso.id)}</span>${esc(caso.nombre)}</a></li>`).join('')}</ul>`
        : '<p class="texto-suave">Todos los casos tienen escenario.</p>'}</section>
    </div>`;
}

export async function vistaEditor(contenedor, requerimiento, parametros) {
  const rutaParametro = parametros.get('ruta');
  const casoParametro = parametros.get('caso');
  const featureNuevo = parametros.get('nuevo') === 'feature' ? { nombre: parametros.get('nombre') ?? 'Nuevo feature', modulo: parametros.get('modulo') ?? 'general' } : null;
  if (!rutaParametro && !casoParametro && !featureNuevo) {
    contenedor.innerHTML = listaParaElegir(await api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`), requerimiento);
    contenedor.querySelector('#form-feature-nuevo').addEventListener('submit', (evento) => {
      evento.preventDefault();
      const { nombre, modulo: moduloNuevo } = Object.fromEntries(new FormData(evento.target));
      location.hash = `#/req/${encodeURIComponent(requerimiento)}/editor?nuevo=feature&nombre=${encodeURIComponent(nombre.trim())}&modulo=${encodeURIComponent(moduloNuevo.trim())}`;
    });
    return null;
  }

  const [{ pasos: catalogo }, datosCasos] = await Promise.all([
    api('GET', '/api/catalogo'),
    casoParametro || featureNuevo ? api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`) : Promise.resolve(null),
  ]);
  let modulo = featureNuevo?.modulo ?? datosCasos?.modulos[0] ?? 'general';
  let estado;
  if (featureNuevo) {
    const textoInicial = plantillaFeature(featureNuevo.nombre, modulo, requerimiento);
    const analisisInicial = await api('POST', '/api/features/analizar', { texto: textoInicial });
    const rutaNueva = `src/features/${requerimiento}/${modulo}/${camelCase(featureNuevo.nombre) || 'nuevoFeature'}.feature`;
    estado = { ...analisisInicial, ruta: rutaNueva, existe: false };
  } else {
    estado = casoParametro
      ? await api('POST', '/api/features/borrador', { requerimiento, modulo, caso: casoParametro })
      : await api('GET', `/api/features?ruta=${encodeURIComponent(rutaParametro)}`);
  }
  const nuevo = Boolean(casoParametro || featureNuevo);
  let ruta = estado.ruta;
  let feature = estado.feature;
  let texto = estado.texto;
  let sinDefinir = new Set(estado.pasosSinDefinir);
  let modo = featureNuevo || !feature ? 'texto' : 'pasos';
  let editorTexto = null;
  let cambios = false;
  let guardado = !nuevo;

  const enlaceReq = encodeURIComponent(requerimiento);
  const casoVuelta = casoParametro ?? parametros.get('volver');
  const modulos = datosCasos ? [...new Set([...datosCasos.modulos, modulo])] : [];
  contenedor.innerHTML = `<header class="cabecera-vista cabecera-editor">
      <nav class="migas" aria-label="Ruta"><a class="boton" href="#/automatizar/${enlaceReq}${casoVuelta ? `?caso=${encodeURIComponent(casoVuelta)}` : ''}">${icono('arrow-left')}Volver a Crear</a>
        <span>${esc(casoParametro ?? ruta.split('/').pop())}</span>${nuevo ? `<span class="chip chip-curso">${featureNuevo ? 'Feature nuevo' : 'Nuevo escenario desde el Excel'}</span>` : ''}</nav>
      <div class="pestanas" role="tablist" aria-label="Modo de edición">
        <button type="button" role="tab" id="pestana-pasos" data-modo="pasos">${icono('list-checks')}Por pasos</button>
        <button type="button" role="tab" id="pestana-texto" data-modo="texto">${icono('type')}Texto</button>
      </div>
    </header>
    <div class="cuerpo-editor">
      <div class="columna-editor">
        ${nuevo ? `<section class="tarjeta tarjeta-modulo">
          <label class="campo">Módulo<input id="modulo" list="lista-modulos" value="${esc(modulo)}" pattern="[A-Za-z][A-Za-z0-9]*" required spellcheck="false"></label>
          <datalist id="lista-modulos">${modulos.map((nombre) => `<option value="${esc(nombre)}">`).join('')}</datalist>
          <p class="texto-suave">El módulo agrupa escenarios de una misma pantalla, por ejemplo <code>cargaDocumento</code>.</p>
        </section>` : ''}
        <div id="aviso-editor"></div>
        <div id="zona-edicion" role="tabpanel"></div>
      </div>
      <aside class="columna-lateral">
        <section class="tarjeta">
          <h2>Se guarda en</h2><p class="codigo ruta-destino" id="ruta-destino">${esc(ruta)}</p>
          ${estado.existe ? `<label class="interruptor aviso-reemplazo"><input type="checkbox" id="reemplazar"> Ya existe: reemplazarlo</label>` : ''}
          <div class="acciones columna">
            <button class="boton boton-primario" type="button" id="guardar">${icono('save')}Guardar</button>
            <button class="boton" type="button" id="revisar">${icono('shield-check')}Revisar pasos</button>
            <button class="boton" type="button" id="ejecutar" ${guardado ? '' : 'disabled'}>${icono('play')}Ejecutar</button>
          </div>
          <div id="resultado-revision" aria-live="polite"></div>
        </section>
        <section class="tarjeta catalogo">
          <h2>Pasos disponibles</h2>
          <label class="buscador">${icono('search')}<span class="oculto-visual">Buscar paso</span><input type="search" id="buscar-paso" placeholder="Buscar paso…"></label>
          <ul class="lista-catalogo" id="lista-catalogo"></ul>
          <p class="texto-suave">Clic en un paso para agregarlo y completa lo que va entre comillas. Lo que diga «Falta automatizar» lo escribe Claude.</p>
        </section>
      </aside>
    </div>
    <datalist id="catalogo-pasos">${catalogo.map((paso) => `<option value="${esc(paso.patron)}">`).join('')}</datalist>`;

  const zona = contenedor.querySelector('#zona-edicion');
  const aviso = contenedor.querySelector('#aviso-editor');

  function pintarCatalogo(filtro = '') {
    const visibles = catalogo.filter((paso) => paso.patron.toLowerCase().includes(filtro.toLowerCase()));
    contenedor.querySelector('#lista-catalogo').innerHTML = visibles.length
      ? visibles.map((paso) => `<li><button type="button" data-patron="${esc(paso.patron)}">${esc(paso.patron)}<span class="texto-suave">${esc(paso.archivo.split('/').pop())}</span></button></li>`).join('')
      : `<li class="texto-suave">${catalogo.length ? 'No hay pasos con ese texto.' : 'Todavía no hay pasos. Aparecen al automatizar.'}</li>`;
  }

  function pintar() {
    for (const pestana of contenedor.querySelectorAll('[role="tab"]')) {
      const activa = pestana.dataset.modo === modo;
      pestana.setAttribute('aria-selected', String(activa));
      pestana.tabIndex = activa ? 0 : -1;
    }
    zona.setAttribute('aria-labelledby', `pestana-${modo}`);
    if (modo === 'pasos' && feature) {
      zona.innerHTML = editorPorPasos(feature, sinDefinir);
    } else {
      zona.innerHTML = `<section class="tarjeta tarjeta-gherkin">${editorGherkin(texto)}</section>`;
      editorTexto = conectarEditorGherkin(zona, () => {}, () => sinDefinir);
    }
    pintarIconos(zona);
  }

  let analisis = null;
  function analizarLuego() {
    cambios = true;
    clearTimeout(analisis);
    analisis = setTimeout(analizarAhora, 500);
  }

  async function analizarAhora() {
    clearTimeout(analisis);
    const resultado = await api('POST', '/api/features/analizar', modo === 'pasos' && feature ? { feature } : { texto });
    texto = resultado.texto;
    sinDefinir = new Set(resultado.pasosSinDefinir);
    if (modo === 'texto') {
      feature = resultado.feature;
      editorTexto?.repintar();
      aviso.innerHTML = feature ? '' : `<div class="tarjeta tarjeta-aviso">${icono('circle-help')}<p>Este escenario se edita solo como texto: ${esc(resultado.motivo)}</p></div>`;
    } else {
      for (const fila of zona.querySelectorAll('.paso-editable')) {
        const valor = fila.querySelector('.texto-paso').value;
        const falta = sinDefinir.has(valor);
        if (fila.classList.contains('paso-falta') === falta) continue;
        fila.classList.toggle('paso-falta', falta);
        fila.querySelector('.chip').outerHTML = falta
          ? `<span class="chip chip-pendiente">${icono('pencil')}Falta automatizar</span>`
          : `<span class="chip chip-ok">${icono('check')}Listo</span>`;
      }
    }
    pintarIconos(aviso);
    return resultado;
  }

  function listaDe(grupo) {
    return grupo === 'antecedentes' ? feature.antecedentes : feature.escenarios[Number(grupo.slice(1))].pasos;
  }

  zona.addEventListener('input', (evento) => {
    const objetivo = evento.target;
    if (objetivo.id === 'texto-feature') texto = objetivo.value;
    else if (objetivo.id === 'nombre-feature') feature.nombre = objetivo.value;
    else if (objetivo.dataset.escenarioCampo) {
      const escenario = feature.escenarios[Number(objetivo.closest('[data-escenario]').dataset.escenario)];
      escenario[objetivo.dataset.escenarioCampo] = objetivo.dataset.escenarioCampo === 'tags'
        ? objetivo.value.split(/\s+/).filter(Boolean) : objetivo.value;
    } else if (objetivo.dataset.campo) {
      const fila = objetivo.closest('.paso-editable');
      listaDe(fila.dataset.grupo)[Number(fila.dataset.indice)][objetivo.dataset.campo] = objetivo.value.trim();
    } else if (objetivo.dataset.ejemplo) {
      const ejemplos = feature.escenarios[Number(objetivo.closest('[data-escenario]').dataset.escenario)].ejemplos;
      if (objetivo.dataset.ejemplo === 'cabeza') ejemplos.encabezados[Number(objetivo.dataset.columna)] = objetivo.value.trim();
      else ejemplos.filas[Number(objetivo.dataset.fila)][Number(objetivo.dataset.columna)] = objetivo.value.trim();
    }
    analizarLuego();
  });

  zona.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-accion]');
    if (!boton) return;
    const accion = boton.dataset.accion;
    const fila = boton.closest('.paso-editable');
    const bloque = boton.closest('[data-escenario]');
    if (fila) {
      const lista = listaDe(fila.dataset.grupo);
      const indice = Number(fila.dataset.indice);
      if (accion === 'quitar') lista.splice(indice, 1);
      const destino = accion === 'subir' ? indice - 1 : indice + 1;
      if ((accion === 'subir' || accion === 'bajar') && destino >= 0 && destino < lista.length) {
        [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
      }
    } else if (accion === 'agregar-paso') {
      feature.escenarios[Number(bloque.dataset.escenario)].pasos.push({ palabra: 'And', texto: '' });
    } else if (accion === 'agregar-fila') {
      const ejemplos = feature.escenarios[Number(bloque.dataset.escenario)].ejemplos;
      ejemplos.filas.push(ejemplos.encabezados.map(() => ''));
    } else if (accion === 'quitar-fila') {
      feature.escenarios[Number(bloque.dataset.escenario)].ejemplos.filas.splice(Number(boton.dataset.fila), 1);
    }
    pintar();
    if (accion === 'agregar-paso') zona.querySelector(`[data-escenario="${bloque.dataset.escenario}"] .paso-editable:last-child .texto-paso`)?.focus();
    analizarLuego();
  });

  contenedor.querySelector('.pestanas').addEventListener('click', async (evento) => {
    const pestana = evento.target.closest('[data-modo]');
    if (!pestana || pestana.dataset.modo === modo) return;
    const resultado = await analizarAhora();
    if (pestana.dataset.modo === 'pasos' && !resultado.feature) {
      avisar('Este texto no se puede editar por pasos; sigue en modo texto.', 'falla');
      return;
    }
    modo = pestana.dataset.modo;
    aviso.innerHTML = '';
    pintar();
  });
  contenedor.querySelector('.pestanas').addEventListener('keydown', (evento) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    const otra = contenedor.querySelector(`[data-modo="${modo === 'pasos' ? 'texto' : 'pasos'}"]`);
    otra.focus();
    otra.click();
  });

  contenedor.querySelector('#modulo')?.addEventListener('input', (evento) => {
    if (!evento.target.checkValidity()) return;
    const anterior = modulo;
    modulo = evento.target.value;
    ruta = ruta.replace(`/${requerimiento}/${anterior}/`, `/${requerimiento}/${modulo}/`);
    contenedor.querySelector('#ruta-destino').textContent = ruta;
    if (feature) {
      for (const escenario of feature.escenarios) {
        escenario.tags = escenario.tags.map((tag) => tag === `@${capitalizar(anterior)}` ? `@${capitalizar(modulo)}` : tag);
      }
      if (modo === 'pasos') pintar();
    }
    analizarLuego();
  });

  contenedor.querySelector('#buscar-paso').addEventListener('input', (evento) => pintarCatalogo(evento.target.value));
  contenedor.querySelector('#lista-catalogo').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-patron]');
    if (!boton) return;
    const paso = boton.dataset.patron.replace(/\{string\}/g, '""');
    if (modo === 'texto') {
      editorTexto?.insertarPaso(paso);
      return;
    }
    if (!feature) return;
    const escenario = feature.escenarios[feature.escenarios.length - 1];
    escenario.pasos.push({ palabra: 'And', texto: paso });
    pintar();
    zona.querySelector('.paso-editable:last-child .texto-paso')?.focus();
    analizarLuego();
  });

  contenedor.querySelector('#revisar').addEventListener('click', async (evento) => {
    const salida = contenedor.querySelector('#resultado-revision');
    const boton = evento.currentTarget;
    boton.disabled = true;
    salida.innerHTML = `<p class="texto-suave">${spinner('chico')} Revisando con bddgen…</p>`;
    try {
      await analizarAhora();
      const resultado = await api('POST', '/api/features/revisar');
      const pendiente = cambios ? ' Guarda para ejecutar los cambios.' : '';
      if (sinDefinir.size) salida.innerHTML = `<div class="tarjeta-error-chica">${icono('pencil')}<div>${sinDefinir.size === 1 ? 'Falta automatizar este paso:' : `Faltan automatizar ${sinDefinir.size} pasos:`}<ul>${[...sinDefinir].map((paso) => `<li>${esc(paso || '(paso vacío)')}</li>`).join('')}</ul></div></div>`;
      else if (resultado.ok || resultado.salida.includes('Missing step definitions')) salida.innerHTML = `<p class="ok">${icono('circle-check')}Los pasos de este escenario están listos.${pendiente}</p>`;
      else salida.innerHTML = `<div class="tarjeta-error-chica">${icono('triangle-alert')}<pre>${esc(resultado.salida.slice(-2000))}</pre></div>`;
      pintarIconos(salida);
    } finally {
      boton.disabled = false;
    }
  });

  contenedor.querySelector('#guardar').addEventListener('click', async () => {
    const crear = nuevo && !contenedor.querySelector('#reemplazar')?.checked;
    if (contenedor.querySelector('#modulo') && !contenedor.querySelector('#modulo').checkValidity()) {
      avisar('El módulo solo puede tener letras y números, sin espacios.', 'falla');
      return;
    }
    try {
      const resultado = await api('PUT', `/api/features?ruta=${encodeURIComponent(ruta)}`, { ...(modo === 'pasos' && feature ? { feature } : { texto }), crear });
      texto = resultado.texto;
      sinDefinir = new Set(resultado.pasosSinDefinir);
      cambios = false;
      guardado = true;
      contenedor.querySelector('#ejecutar').disabled = false;
      avisar(`Guardado en ${resultado.ruta}`, 'ok');
      if (casoParametro) location.hash = `#/automatizar/${enlaceReq}?caso=${encodeURIComponent(casoParametro)}`;
      else if (nuevo) location.hash = `#/req/${enlaceReq}/editor?ruta=${encodeURIComponent(resultado.ruta)}`;
      else if (modo === 'pasos') pintar();
    } catch (error) {
      avisar(error.message, 'falla');
    }
  });

  contenedor.querySelector('#ejecutar').addEventListener('click', async () => {
    if (vivo.ejecutando) {
      avisar('Ya hay una ejecución en curso.', 'falla');
      return;
    }
    try {
      await api('POST', '/api/ejecutar', { ruta, headless: localStorage.getItem('sinVentana') === 'true' });
      const caso = casoParametro ?? feature?.escenarios[0]?.tags.find((tag) => /\d/.test(tag) && tag !== `@${requerimiento}`)?.slice(1);
      location.hash = `#/automatizar/${enlaceReq}${caso ? `?caso=${encodeURIComponent(caso)}` : ''}`;
    } catch (error) {
      avisar(error.message, 'falla');
    }
  });

  const avisarSalida = (evento) => {
    if (!cambios) return;
    evento.preventDefault();
  };
  window.addEventListener('beforeunload', avisarSalida);
  const atajos = (evento) => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 's') {
      evento.preventDefault();
      contenedor.querySelector('#guardar')?.click();
    }
  };
  document.addEventListener('keydown', atajos);

  pintarCatalogo();
  pintar();
  if (!feature) await analizarAhora();
  return () => {
    window.removeEventListener('beforeunload', avisarSalida);
    document.removeEventListener('keydown', atajos);
  };
}
