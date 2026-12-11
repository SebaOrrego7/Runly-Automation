import { api, avisar, conCarga, esc, rutaArchivo } from '../api.js';
import { icono, pintarIconos } from '../iconos.js';

const PALABRAS = [['Given', 'Dado'], ['When', 'Cuando'], ['Then', 'Entonces'], ['And', 'Y']];
const BUSCADORES = [['boton', 'Botón llamado'], ['campo', 'Campo con la etiqueta'], ['enlace', 'Enlace llamado'], ['lista', 'Lista llamada'], ['casilla', 'Casilla llamada'], ['texto', 'Texto visible'], ['css', 'Selector CSS']];
const AUTOMATICOS = new Set(['paso', 'descripcion']);
const SIMPLES = {
  ir: { boton: 'Abrir una página', icono: 'external-link', valor: '¿Qué dirección?' },
  clic: { boton: 'Hacer clic', icono: 'crosshair', elemento: 'boton' },
  escribir: { boton: 'Escribir', icono: 'file-text', elemento: 'campo', valor: '¿Qué escribe?' },
  elegir: { boton: 'Elegir de una lista', icono: 'chevron-down', elemento: 'lista', valor: '¿Qué opción?' },
  ver: { boton: 'Comprobar que se ve', icono: 'circle-check', elemento: 'texto' },
};
const COSAS = { boton: 'el botón', campo: 'el campo', enlace: 'el enlace', lista: 'la lista', casilla: 'la casilla', texto: 'el texto', css: 'el elemento' };

function explicar(accion) {
  const [tipo, ...resto] = String(accion.elemento ?? '').split(':');
  const cosa = resto.join(':') ? `${COSAS[tipo] ?? 'el elemento'} «${resto.join(':')}»` : 'el elemento que elijas';
  const dato = accion.valor ? (accion.valor.startsWith('config:') ? `el dato «${accion.valor.slice(7)}» de tu configuración` : `«${accion.valor}»`) : '…';
  if (accion.tipo === 'ir') return `Abre ${accion.valor ? dato : 'la dirección que indiques'}.`;
  if (accion.tipo === 'clic') return `Hace clic en ${cosa}.`;
  if (accion.tipo === 'escribir') return `Escribe ${dato} en ${cosa}.`;
  if (accion.tipo === 'elegir') return `Elige ${dato} en ${cosa}.`;
  return `Comprueba que se ve ${cosa}.`;
}

const enMayusculas = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).slice(0, 8)
  .map((palabra) => palabra[0].toUpperCase() + palabra.slice(1)).join('');

function opciones(pares, elegida) {
  return pares.map(([valor, texto]) => `<option value="${esc(valor)}" ${valor === elegida ? 'selected' : ''}>${esc(texto)}</option>`).join('');
}

export async function vistaAyudante(contenedor, requerimiento, id) {
  const { caso, borrador, catalogo, gherkin, creaPagina, siguientes } = await api('GET', `/api/ayudante/${encodeURIComponent(requerimiento)}/${encodeURIComponent(id)}`);
  const pasos = borrador.pasos.length ? borrador.pasos : [{ palabra: 'Given', texto: '', acciones: [] }];
  let existentes = [];
  let temporizador = null;
  let activo = true;
  let turno = 0;
  const siguiente = siguientes[siguientes.indexOf(id) + 1];
  const ETAPAS = gherkin
    ? [['Feature', 'Estás escribiendo el feature: una frase por cada paso.'], ['Steps', 'Estás creando los steps: en cada frase, aprieta lo que hay que hacer.'], ['Page', 'Estás creando la page: di sobre qué elemento y con qué dato.'], ['Ejecutar', 'Revisa el código y pruébalo.']]
    : [['Pasos', 'Estás escribiendo los pasos: una frase por cada uno.'], ['Acciones', 'En cada frase, aprieta lo que hay que hacer.'], ['Datos', 'Di sobre qué elemento y con qué dato.'], ['Ejecutar', 'Revisa el código y pruébalo.']];
  let etapa = 1;
  let ultima = null;
  let avisoActual = '';
  let guardado = false;

  const metodoDe = (accion) => catalogo.paginas.find((pagina) => pagina.clase === accion.clase)?.metodos.find((metodo) => metodo.nombre === accion.metodo);
  const nombres = borrador.nombres ?? { feature: '', steps: '', pagina: '' };
  const actual = () => ({ requerimiento, id, nombre: borrador.nombre, nombres, pasos });
  const campoNombre = (parte, titulo, extension) => `<label class="nombre-archivo"><span>${titulo}</span>
      <input data-nombre="${parte}" value="${esc(nombres[parte])}" autocomplete="off" spellcheck="false"><code>${extension}</code></label>`;

  const rotulo = (nombre) => (nombre === 'element' ? 'Elemento' : `${nombre[0].toUpperCase()}${nombre.slice(1)}`);

  const esSecreto = (nombre) => /clave|contrase|password|passwd|secret|token/i.test(nombre ?? '');
  const oculto = (nombre, valor) => (esSecreto(nombre) && !String(valor ?? '').startsWith('config:') ? 'type="password"' : '');
  const nota = (nombre) => (esSecreto(nombre) ? '<small class="texto-suave">Se guarda en .env.local, no en el código.</small>' : '');

  function campoArgumento(parametro, valor, paso, accion, indice) {
    if (AUTOMATICOS.has(parametro.nombre)) return '';
    const datos = `data-paso="${paso}" data-accion="${accion}" data-argumento="${indice}"`;
    if (parametro.tipo.includes('Locator')) {
      const [tipo, ...resto] = (valor || 'boton:').split(':');
      return `<span class="argumento argumento-elemento"><span>${esc(rotulo(parametro.nombre))}</span>
        <select ${datos} data-parte="tipo" aria-label="Cómo encontrar ${esc(parametro.nombre)}">${opciones(BUSCADORES, tipo)}</select>
        <input ${datos} data-parte="valor" value="${esc(resto.join(':'))}" aria-label="Nombre o selector de ${esc(parametro.nombre)}" autocomplete="off"></span>`;
    }
    return `<label class="argumento"><span>${esc(rotulo(parametro.nombre))}${parametro.opcional ? ' (opcional)' : ''}</span>
      <input ${datos} value="${esc(valor)}" ${oculto(parametro.nombre, valor)} list="claves-config" autocomplete="off">${nota(parametro.nombre)}</label>`;
  }

  const visibles = (accion) => (accion.tipo ? [accion.tipo] : (metodoDe(accion)?.parametros ?? []).filter((parametro) => !AUTOMATICOS.has(parametro.nombre)));
  const reutiliza = (indice) => Boolean(gherkin && existentes[indice]);
  const frase = (paso) => `<span class="palabra-armar">${esc(PALABRAS.find(([valor]) => valor === paso.palabra)?.[1] ?? 'Y')}</span> ${esc(paso.texto || 'Paso sin texto')}`;

  function filaFrase(paso, indice) {
    return `<li class="paso-armado" data-numero="${indice + 1}">
      <div class="paso-linea">
        <select data-palabra="${indice}" aria-label="Tipo de paso">${opciones(PALABRAS, paso.palabra)}</select>
        <input data-texto="${indice}" value="${esc(paso.texto)}" list="pasos-existentes" placeholder="Escribe el paso o elige uno que ya existe" aria-label="Paso ${indice + 1}" autocomplete="off">
        <button class="boton-icono" type="button" data-subir="${indice}" aria-label="Subir paso" ${indice ? '' : 'disabled'}>${icono('arrow-up')}</button>
        <button class="boton-icono" type="button" data-quitar="${indice}" aria-label="Quitar paso">${icono('trash-2')}</button>
      </div>
      <p class="paso-estado" data-estado="${indice}"></p>
    </li>`;
  }

  function filaMetodos(paso, indice) {
    if (!paso.texto.trim()) return '';
    if (reutiliza(indice)) return `<li class="paso-armado reutilizado" data-numero="${indice + 1}"><p class="frase-armar">${frase(paso)}</p><p class="paso-estado ok">Ya existe en tu proyecto</p></li>`;
    return `<li class="paso-armado" data-numero="${indice + 1}">
      <p class="frase-armar">${frase(paso)}</p>
      ${paso.acciones.length ? `<ol class="metodos-elegidos">${paso.acciones.map((accion, posicion) => `<li><span>${accion.tipo ? esc(SIMPLES[accion.tipo].boton) : `<code>${esc(accion.clase)}.${esc(accion.metodo)}</code>`}</span><button class="boton-icono" type="button" data-quitar-accion="${posicion}" data-paso="${indice}" aria-label="Quitar acción">${icono('x')}</button></li>`).join('')}</ol>` : ''}
      <div class="acciones-simples" role="group" aria-label="Agregar una acción">${Object.entries(SIMPLES).map(([tipo, simple]) => `<button type="button" data-simple="${tipo}" data-paso="${indice}">${icono(simple.icono)}${simple.boton}</button>`).join('')}</div>
      ${catalogo.paginas.length ? `<select class="elegir-metodo" data-agregar-metodo="${indice}" aria-label="Usar un método que ya existe">
        <option value="">O usa algo que ya tiene tu proyecto…</option>
        ${catalogo.paginas.map((pagina) => `<optgroup label="${esc(pagina.clase)}">${pagina.metodos.map((metodo) => `<option value="${esc(`${pagina.clase}.${metodo.nombre}`)}">${esc(metodo.nombre)}</option>`).join('')}</optgroup>`).join('')}
      </select>` : ''}
    </li>`;
  }

  function camposSimples(accion, paso, posicion) {
    const simple = SIMPLES[accion.tipo];
    const datos = `data-paso="${paso}" data-accion="${posicion}"`;
    const [tipo, ...resto] = String(accion.elemento || `${simple.elemento}:`).split(':');
    return `${simple.elemento ? `<span class="argumento argumento-elemento"><span>¿Sobre qué?</span>
        <select ${datos} data-simple-parte="tipo" aria-label="Cómo encontrarlo">${opciones(BUSCADORES, tipo)}</select>
        <input ${datos} data-simple-parte="valor" value="${esc(resto.join(':'))}" placeholder="Como se ve en pantalla" aria-label="Nombre del elemento" autocomplete="off"></span>` : ''}
      ${simple.valor ? `<label class="argumento"><span>${simple.valor}</span><input ${datos} data-dato value="${esc(accion.valor ?? '')}" ${oculto(accion.elemento, accion.valor)} list="claves-config" autocomplete="off">${nota(accion.elemento)}</label>` : ''}`;
  }

  function filaDatos(paso, indice) {
    const acciones = reutiliza(indice) ? [] : paso.acciones.map((accion, posicion) => ({ accion, posicion })).filter(({ accion }) => visibles(accion).length);
    if (!acciones.length) return '';
    return `<li class="paso-armado" data-numero="${indice + 1}">
      <p class="frase-armar">${frase(paso)}</p>
      <ol class="acciones-paso-lista">${acciones.map(({ accion, posicion }) => `<li class="accion">
        ${accion.tipo
          ? `<p class="explica" data-explica="${indice}.${posicion}">${esc(explicar(accion))}</p><div class="argumentos">${camposSimples(accion, indice, posicion)}</div>`
          : `<code class="accion-nombre" title="${esc(metodoDe(accion)?.ayuda ?? '')}">${esc(accion.metodo)}</code>
        <div class="argumentos">${(metodoDe(accion)?.parametros ?? []).map((parametro, numero) => campoArgumento(parametro, accion.argumentos[numero] ?? '', indice, posicion, numero)).join('')}</div>`}
      </li>`).join('')}</ol>
    </li>`;
  }

  function nuevaAccion(tipo, paso) {
    const texto = /"([^"]*)"/.exec(paso.texto)?.[1] ?? '';
    const valor = tipo === 'ir' ? (catalogo.claves.includes('app.url') ? 'config:app.url' : '') : SIMPLES[tipo].valor ? texto : '';
    return { clase: '', metodo: '', argumentos: [], tipo, elemento: '', valor };
  }

  function pintarPasos(origen) {
    const listas = { 1: filaFrase, 2: filaMetodos, 3: filaDatos };
    for (const [numero, fila] of Object.entries(listas)) {
      if (origen === 'respuesta' && Number(numero) !== 2 && Number(numero) !== 3) continue;
      const destino = contenedor.querySelector(`#lista-${numero}`);
      if (origen === 'respuesta' && destino.contains(document.activeElement)) continue;
      const html = pasos.map(fila).join('');
      destino.innerHTML = html || `<li class="vacio-armar">${Number(numero) === 3 ? 'No hay nada que completar. Sigue a Ejecutar.' : 'Escribe primero los pasos.'}</li>`;
    }
    const filaPagina = contenedor.querySelector('[data-nombre="pagina"]')?.closest('.nombre-archivo');
    if (filaPagina) filaPagina.hidden = !pasos.some((paso, indice) => !reutiliza(indice) && paso.acciones.some((accion) => accion.tipo));
    pintarEstados();
    pintarIconos(contenedor);
  }

  function pintarEstados() {
    contenedor.querySelectorAll('[data-estado]').forEach((elemento) => {
      const indice = Number(elemento.dataset.estado);
      const existe = reutiliza(indice);
      elemento.textContent = existe ? 'Ya existe en tu proyecto: se reutiliza.' : '';
      elemento.classList.toggle('ok', existe);
    });
    const listas = [pasos.length > 0 && pasos.every((paso) => paso.texto.trim()), pasos.every((paso, indice) => reutiliza(indice) || paso.acciones.length)];
    listas.push(listas[1] && !avisoActual);
    contenedor.querySelectorAll('[data-etapa]').forEach((boton) => boton.classList.toggle('hecha', Boolean(listas[Number(boton.dataset.etapa) - 1]) && Number(boton.dataset.etapa) !== etapa));
  }

  function mostrarDestino() {
    const destino = contenedor.querySelector('#donde-guarda');
    const rutas = ultima && !ultima.aviso ? ultima.archivos.map((archivo) => archivo.ruta) : [];
    destino.classList.toggle('guardado', guardado);
    destino.innerHTML = !rutas.length
      ? `${icono('triangle-alert')}<div><strong>Todavía no se puede guardar</strong><p>${esc(ultima?.aviso ?? 'Completa los pasos.')}</p></div>`
      : `${icono(guardado ? 'circle-check' : 'folder-open')}<div><strong>${guardado ? 'Guardado en tu repositorio' : 'Al guardar, Runly crea estos archivos en tu repositorio'}</strong>
        <ul>${rutas.map((ruta) => `<li><code>${esc(ruta)}</code></li>`).join('')}</ul>
        <p>${guardado ? 'Ya puedes verlos en tu editor.' : 'No tienes que copiar nada.'}</p></div>`;
    pintarIconos(destino);
  }

  function mostrarCodigo() {
    const destino = contenedor.querySelector('#vista-codigo');
    if (!ultima) return;
    mostrarDestino();
    if (ultima.aviso) {
      destino.innerHTML = etapa > 2 ? `<p class="aviso-codigo">${icono('triangle-alert')}${esc(ultima.aviso)}</p>` : '<p class="texto-suave">El código aparece cuando completes los datos.</p>';
    } else {
      const clase = (ruta) => (ruta.endsWith('.feature') ? 1 : /Page\.ts$/.test(ruta) ? 3 : 2);
      const todos = ultima.archivos.map((archivo, indice) => ({ archivo, indice }));
      const propios = todos.filter(({ archivo }) => clase(archivo.ruta) === etapa);
      const mostrados = etapa === 4 || !gherkin ? todos : propios.length || etapa !== 3 ? propios : todos.filter(({ archivo }) => clase(archivo.ruta) === 2);
      destino.innerHTML = `<p class="rotulo-vista">${guardado ? 'Así quedó en tu repositorio' : 'Vista previa: se escribe al guardar'}</p>${mostrados.map(({ archivo, indice }) => `<figure class="archivo-generado">
          <figcaption><code title="${esc(archivo.ruta)}">${esc(archivo.ruta.split('/').at(-1))}</code><button class="boton-icono" type="button" data-copiar="${indice}" aria-label="Copiar" title="Copiar">${icono('copy')}</button></figcaption>
          <pre>${esc(archivo.texto)}</pre></figure>`).join('') || '<p class="texto-suave">Aquí no se crea código nuevo: se reutiliza el de tu proyecto.</p>'}
        ${etapa === 4 ? `<figure class="archivo-generado"><figcaption><span>Para ejecutarlo</span><button class="boton-icono" type="button" data-copiar="comando" aria-label="Copiar" title="Copiar">${icono('copy')}</button></figcaption><pre>${esc(ultima.comando)}</pre></figure>` : ''}`;
    }
    pintarIconos(destino);
  }

  function irA(numero) {
    etapa = Math.min(4, Math.max(1, numero));
    contenedor.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = Number(panel.dataset.panel) !== etapa; });
    contenedor.querySelectorAll('[data-etapa]').forEach((boton) => boton.setAttribute('aria-current', Number(boton.dataset.etapa) === etapa ? 'step' : 'false'));
    contenedor.querySelector('#atras-armar').hidden = etapa === 1;
    contenedor.querySelector('#seguir-armar').hidden = etapa === 4;
    pintarPasos();
    mostrarCodigo();
  }

  const detenerBoton = () => contenedor.querySelector('#detener-caso');

  async function actualizarVista() {
    const mio = ++turno;
    try {
      const respuesta = await api('POST', '/api/ayudante/vista', actual());
      if (!activo || mio !== turno) return;
      const cambio = JSON.stringify(existentes) !== JSON.stringify(respuesta.existentes);
      existentes = respuesta.existentes;
      avisoActual = respuesta.aviso ?? '';
      ultima = respuesta;
      if (cambio) pintarPasos('respuesta');
      else pintarEstados();
      mostrarCodigo();
      contenedor.querySelector('#guardar-caso').disabled = Boolean(respuesta.aviso);
      if (detenerBoton().hidden) contenedor.querySelector('#ejecutar-caso').disabled = Boolean(respuesta.aviso);
    } catch (error) {
      if (activo) contenedor.querySelector('#vista-codigo').innerHTML = `<p class="aviso-codigo">${esc(error.message)}</p>`;
    }
  }

  function programar() {
    guardado = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(actualizarVista, 350);
  }

  function cambiarFeature(valor) {
    const siguen = { steps: nombres.steps === nombres.feature, pagina: nombres.pagina === enMayusculas(nombres.feature) };
    nombres.feature = valor;
    if (siguen.steps) nombres.steps = valor;
    if (siguen.pagina) nombres.pagina = enMayusculas(valor);
    for (const parte of ['steps', 'pagina']) {
      const campo = contenedor.querySelector(`[data-nombre="${parte}"]`);
      if (campo) campo.value = nombres[parte];
    }
  }

  const intro = (numero) => `<p class="intro-etapa">${ETAPAS[numero - 1][1]}</p>`;
  contenedor.innerHTML = `<header class="cabecera-vista cabecera-armar">
      <div><h1>${esc(caso.id)}: ${esc(caso.nombre || 'Sin nombre')}</h1><p class="texto-suave">A mano, con lo que tu proyecto ya tiene. No gasta tokens.</p></div>
      <div class="barra">
        <a class="boton" href="#/req/${encodeURIComponent(requerimiento)}?caso=${encodeURIComponent(id)}">${icono('arrow-left')}Volver a Crear</a>
        ${siguiente ? `<a class="boton" href="#/armar/${encodeURIComponent(requerimiento)}/${encodeURIComponent(siguiente)}">Siguiente caso</a>` : ''}
      </div>
    </header>
    <nav class="etapas-armar" aria-label="Pasos para crear la prueba">${ETAPAS.map(([nombre], indice) => `<button type="button" data-etapa="${indice + 1}"><span>${indice + 1}</span>${nombre}</button>`).join('')}</nav>
    <div class="ayudante" id="armado">
      <section class="ayudante-pasos">
        <div data-panel="1">${intro(1)}
          ${gherkin ? campoNombre('feature', 'Nombre del feature', '.feature') : ''}
          <details class="tarjeta del-excel" open><summary>Lo que dice el Excel</summary>
            <p class="texto-excel">${esc(caso.pasos || 'Sin pasos')}</p>
            ${caso.esperado ? `<p class="texto-excel"><strong>Resultado esperado:</strong> ${esc(caso.esperado)}</p>` : ''}
          </details>
          <ol class="lista-armada" id="lista-1"></ol>
          <button class="boton" type="button" id="agregar-paso">${icono('plus')}Agregar paso</button>
        </div>
        <div data-panel="2" hidden>${intro(2)}${campoNombre('steps', gherkin ? 'Nombre de los steps' : 'Nombre de la prueba', gherkin ? '.steps.ts' : '.spec.ts')}<ol class="lista-armada" id="lista-2"></ol></div>
        <div data-panel="3" hidden>${intro(3)}${creaPagina ? campoNombre('pagina', 'Nombre de la page', 'Page.ts') : ''}<ol class="lista-armada" id="lista-3"></ol></div>
        <div data-panel="4" hidden>${intro(4)}
          <div class="donde-guarda" id="donde-guarda" aria-live="polite"></div>
          <div class="barra barra-codigo">
            <button class="boton boton-primario boton-grande" type="button" id="ejecutar-caso">${icono('play')}Guardar y probar</button>
            <button class="boton boton-grande" type="button" id="guardar-caso">${icono('save')}Guardar en mi repositorio</button>
            <button class="boton boton-peligro" type="button" id="detener-caso" hidden>${icono('square')}Detener</button>
          </div>
          <div id="resultado-caso" aria-live="polite"></div>
        </div>
        <div class="pie-armar">
          <button class="boton" type="button" id="atras-armar">${icono('arrow-left')}Atrás</button>
          <button class="boton boton-primario" type="button" id="seguir-armar">Siguiente${icono('arrow-right')}</button>
        </div>
      </section>
      <section class="ayudante-codigo" aria-label="Código generado"><div id="vista-codigo" aria-live="polite"></div></section>
    </div>
    <datalist id="pasos-existentes">${catalogo.pasos.map((paso) => `<option value="${esc(paso.texto)}"></option>`).join('')}</datalist>
    <datalist id="claves-config">${catalogo.claves.map((clave) => `<option value="config:${esc(clave)}">Leer ${esc(clave)} de la configuración</option>`).join('')}</datalist>`;

  contenedor.querySelector('.etapas-armar').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-etapa]');
    if (boton) irA(Number(boton.dataset.etapa));
  });
  contenedor.querySelector('#atras-armar').addEventListener('click', () => irA(etapa - 1));
  contenedor.querySelector('#seguir-armar').addEventListener('click', () => irA(etapa + 1));
  contenedor.querySelector('#vista-codigo').addEventListener('click', async (evento) => {
    const boton = evento.target.closest('[data-copiar]');
    if (!boton) return;
    const texto = boton.dataset.copiar === 'comando' ? ultima.comando : ultima.archivos[Number(boton.dataset.copiar)].texto;
    try {
      await navigator.clipboard.writeText(texto);
      avisar('Copiado', 'ok');
    } catch {
      avisar('El navegador no dejó copiar: selecciona el texto a mano.', 'falla');
    }
  });

  const lista = contenedor.querySelector('#armado');
  lista.addEventListener('input', (evento) => {
    const campo = evento.target;
    if (campo.dataset.nombre === 'feature') cambiarFeature(campo.value);
    else if (campo.dataset.nombre !== undefined) nombres[campo.dataset.nombre] = campo.value;
    else if (campo.dataset.simpleParte !== undefined || campo.dataset.dato !== undefined) {
      const accion = pasos[campo.dataset.paso].acciones[campo.dataset.accion];
      if (campo.dataset.dato !== undefined) accion.valor = campo.value;
      else {
        const grupo = campo.closest('.argumento-elemento');
        const valor = grupo.querySelector('[data-simple-parte="valor"]').value;
        accion.elemento = `${grupo.querySelector('[data-simple-parte="tipo"]').value}:${valor}`;
      }
      contenedor.querySelector(`[data-explica="${campo.dataset.paso}.${campo.dataset.accion}"]`).textContent = explicar(accion);
    } else if (campo.dataset.texto !== undefined) pasos[campo.dataset.texto].texto = campo.value;
    else if (campo.dataset.argumento !== undefined) {
      const accion = pasos[campo.dataset.paso].acciones[campo.dataset.accion];
      const posicion = Number(campo.dataset.argumento);
      for (let indice = 0; indice < posicion; indice++) accion.argumentos[indice] ??= '';
      if (campo.dataset.parte) {
        const grupo = campo.closest('.argumento-elemento');
        const valor = grupo.querySelector('[data-parte="valor"]').value;
        accion.argumentos[posicion] = valor ? `${grupo.querySelector('[data-parte="tipo"]').value}:${valor}` : '';
      } else accion.argumentos[posicion] = campo.value;
    } else return;
    programar();
  });
  lista.addEventListener('change', (evento) => {
    const campo = evento.target;
    if (campo.dataset.palabra !== undefined) {
      pasos[campo.dataset.palabra].palabra = campo.value;
      programar();
    } else if (campo.dataset.agregarMetodo !== undefined && campo.value) {
      const [clase, metodo] = campo.value.split('.');
      pasos[campo.dataset.agregarMetodo].acciones.push({ clase, metodo, argumentos: [] });
      pintarPasos();
      programar();
    }
  });
  lista.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button');
    if (!boton) return;
    if (boton.dataset.simple !== undefined) {
      const paso = pasos[boton.dataset.paso];
      paso.acciones.push(nuevaAccion(boton.dataset.simple, paso));
      pintarPasos();
      return programar();
    }
    if (boton.dataset.quitar !== undefined) pasos.splice(Number(boton.dataset.quitar), 1);
    else if (boton.dataset.subir !== undefined) pasos.splice(boton.dataset.subir - 1, 0, ...pasos.splice(Number(boton.dataset.subir), 1));
    else if (boton.dataset.quitarAccion !== undefined) pasos[boton.dataset.paso].acciones.splice(Number(boton.dataset.quitarAccion), 1);
    else return;
    if (boton.dataset.quitarAccion === undefined) existentes = [];
    pintarPasos();
    programar();
  });
  contenedor.querySelector('#agregar-paso').addEventListener('click', () => {
    pasos.push({ palabra: pasos.length ? 'And' : 'Given', texto: '', acciones: [] });
    pintarPasos();
    lista.querySelector(`[data-texto="${pasos.length - 1}"]`).focus();
    programar();
  });
  contenedor.querySelector('#guardar-caso').addEventListener('click', async (evento) => {
    try {
      const { rutas } = await conCarga(evento.currentTarget, 'Guardando…', () => api('POST', '/api/ayudante/guardar', actual()));
      guardado = true;
      mostrarCodigo();
      avisar(`Guardado en tu repositorio: ${rutas.length} ${rutas.length === 1 ? 'archivo' : 'archivos'}`, 'ok');
    } catch (error) {
      avisar(error.message, 'falla');
    }
    pintarIconos(contenedor);
  });

  contenedor.querySelector('#detener-caso').addEventListener('click', () => api('POST', '/api/ayudante/detener', {}));
  contenedor.querySelector('#ejecutar-caso').addEventListener('click', async (evento) => {
    const caja = contenedor.querySelector('#resultado-caso');
    const boton = evento.currentTarget;
    caja.innerHTML = '<p class="texto-suave">Guardado. Corriendo la prueba: se abre el navegador y puede tardar un minuto.</p>';
    detenerBoton().hidden = false;
    try {
      const fin = await conCarga(boton, 'Ejecutando…', () => api('POST', '/api/ayudante/ejecutar', actual()));
      if (!activo) return;
      guardado = true;
      mostrarCodigo();
      caja.innerHTML = `<div class="resultado ${fin.paso ? 'resultado-ok' : 'resultado-falla'}">
          <strong>${icono(fin.paso ? 'circle-check' : 'circle-x')}${fin.paso ? 'La prueba pasó' : 'La prueba falló'}</strong>
          ${fin.motivo ? `<p>${esc(fin.motivo)}</p>` : ''}
          ${fin.captura ? `<img src="${rutaArchivo(fin.captura)}?${Date.now()}" alt="Pantalla al fallar">` : ''}
          <div class="barra">${fin.reporte ? `<a class="boton" href="${rutaArchivo(fin.reporte)}" target="_blank" rel="noopener">${icono('external-link')}Reporte</a>` : ''}
            ${fin.pdfs.map((pdf) => `<a class="boton" href="${rutaArchivo(pdf)}" target="_blank" rel="noopener">${icono('file-text')}PDF</a>`).join('')}</div>
          <details><summary>Salida de la consola</summary><pre>${esc(fin.consola)}</pre></details>
        </div>`;
    } catch (error) {
      if (activo) caja.innerHTML = `<p class="aviso-codigo">${icono('triangle-alert')}${esc(error.message)}</p>`;
    }
    if (activo) detenerBoton().hidden = true;
    pintarIconos(contenedor);
  });

  irA(1);
  await actualizarVista();
  return () => {
    activo = false;
    clearTimeout(temporizador);
  };
}
