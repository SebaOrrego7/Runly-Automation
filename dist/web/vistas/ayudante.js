import { api, avisar, conCarga, esc, rutaArchivo } from '../api.js';
import { icono, pintarIconos } from '../iconos.js';

const PALABRAS = [['Given', 'Dado'], ['When', 'Cuando'], ['Then', 'Entonces'], ['And', 'Y']];
const BUSCADORES = [['boton', 'Botón llamado'], ['campo', 'Campo con la etiqueta'], ['enlace', 'Enlace llamado'], ['lista', 'Lista llamada'], ['casilla', 'Casilla llamada'], ['texto', 'Texto visible'], ['css', 'Selector CSS']];
const AUTOMATICOS = new Set(['paso', 'descripcion']);

function opciones(pares, elegida) {
  return pares.map(([valor, texto]) => `<option value="${esc(valor)}" ${valor === elegida ? 'selected' : ''}>${esc(texto)}</option>`).join('');
}

export async function vistaAyudante(contenedor, requerimiento, id) {
  const { caso, borrador, catalogo, gherkin, siguientes } = await api('GET', `/api/ayudante/${encodeURIComponent(requerimiento)}/${encodeURIComponent(id)}`);
  const pasos = borrador.pasos.length ? borrador.pasos : [{ palabra: 'Given', texto: '', acciones: [] }];
  let existentes = [];
  let temporizador = null;
  let activo = true;
  let turno = 0;
  const siguiente = siguientes[siguientes.indexOf(id) + 1];

  const metodoDe = (accion) => catalogo.paginas.find((pagina) => pagina.clase === accion.clase)?.metodos.find((metodo) => metodo.nombre === accion.metodo);
  const actual = () => ({ requerimiento, id, nombre: borrador.nombre, pasos });

  function campoArgumento(parametro, valor, paso, accion, indice) {
    if (AUTOMATICOS.has(parametro.nombre)) return '';
    const datos = `data-paso="${paso}" data-accion="${accion}" data-argumento="${indice}"`;
    if (parametro.tipo.includes('Locator')) {
      const [tipo, ...resto] = (valor || 'boton:').split(':');
      return `<span class="argumento argumento-elemento"><span>${esc(parametro.nombre)}</span>
        <select ${datos} data-parte="tipo" aria-label="Cómo encontrar ${esc(parametro.nombre)}">${opciones(BUSCADORES, tipo)}</select>
        <input ${datos} data-parte="valor" value="${esc(resto.join(':'))}" aria-label="Nombre o selector de ${esc(parametro.nombre)}" autocomplete="off">
        <button class="boton" type="button" data-senalar ${datos}>${icono('crosshair')}Señalar en la página</button></span>`;
    }
    return `<label class="argumento"><span>${esc(parametro.nombre)}${parametro.opcional ? ' (opcional)' : ''}</span>
      <input ${datos} value="${esc(valor)}" list="claves-config" autocomplete="off"></label>`;
  }

  function filaAccion(accion, paso, indice) {
    const metodo = metodoDe(accion);
    return `<li class="accion">
      <div class="accion-titulo"><code>${esc(accion.clase)}.${esc(accion.metodo)}</code>
        <button class="boton-icono" type="button" data-quitar-accion="${indice}" data-paso="${paso}" aria-label="Quitar método">${icono('x')}</button></div>
      ${metodo?.ayuda ? `<p class="texto-suave">${esc(metodo.ayuda)}</p>` : ''}
      <div class="argumentos">${(metodo?.parametros ?? []).map((parametro, posicion) => campoArgumento(parametro, accion.argumentos[posicion] ?? '', paso, indice, posicion)).join('')}</div>
    </li>`;
  }

  function tarjetaPaso(paso, indice) {
    return `<li class="paso-armado">
      <div class="paso-linea">
        <select data-palabra="${indice}" aria-label="Tipo de paso">${opciones(PALABRAS, paso.palabra)}</select>
        <input data-texto="${indice}" value="${esc(paso.texto)}" list="pasos-existentes" placeholder="Escribe el paso o elige uno que ya existe" aria-label="Paso ${indice + 1}" autocomplete="off">
        <button class="boton-icono" type="button" data-subir="${indice}" aria-label="Subir paso" ${indice ? '' : 'disabled'}>${icono('arrow-up')}</button>
        <button class="boton-icono" type="button" data-quitar="${indice}" aria-label="Quitar paso">${icono('trash-2')}</button>
      </div>
      <p class="paso-estado" data-estado="${indice}"></p>
      <div class="paso-metodos" data-metodos="${indice}">
        ${paso.acciones.length ? `<ol class="acciones-paso-lista">${paso.acciones.map((accion, posicion) => filaAccion(accion, indice, posicion)).join('')}</ol>` : ''}
        <select class="elegir-metodo" data-agregar-metodo="${indice}" aria-label="Agregar un método del proyecto">
          <option value="">Agregar un método del proyecto…</option>
          ${catalogo.paginas.map((pagina) => `<optgroup label="${esc(pagina.clase)}">${pagina.metodos.map((metodo) => `<option value="${esc(`${pagina.clase}.${metodo.nombre}`)}">${esc(metodo.nombre)}${metodo.parametros.length ? ` (${esc(metodo.parametros.filter((parametro) => !AUTOMATICOS.has(parametro.nombre)).map((parametro) => parametro.nombre).join(', '))})` : ''}</option>`).join('')}</optgroup>`).join('')}
        </select>
      </div>
    </li>`;
  }

  function pintarPasos() {
    contenedor.querySelector('#lista-pasos').innerHTML = pasos.map(tarjetaPaso).join('');
    pintarEstados();
    pintarIconos(contenedor);
  }

  function pintarEstados() {
    contenedor.querySelectorAll('[data-estado]').forEach((elemento) => {
      const indice = Number(elemento.dataset.estado);
      const existe = gherkin && existentes[indice];
      elemento.textContent = !pasos[indice]?.texto.trim() ? '' : existe ? 'Este paso ya existe en tu proyecto: se reutiliza.' : pasos[indice].acciones.length ? 'Paso nuevo.' : 'Paso nuevo sin métodos: quedará pendiente.';
      elemento.classList.toggle('ok', Boolean(existe));
      contenedor.querySelector(`[data-metodos="${indice}"]`).hidden = Boolean(existe);
    });
  }

  const detenerBoton = () => contenedor.querySelector('#detener-caso');

  async function actualizarVista() {
    const mio = ++turno;
    try {
      const respuesta = await api('POST', '/api/ayudante/vista', actual());
      if (!activo || mio !== turno) return;
      existentes = respuesta.existentes;
      pintarEstados();
      contenedor.querySelector('#vista-codigo').innerHTML = respuesta.aviso
        ? `<p class="aviso-codigo">${icono('triangle-alert')}${esc(respuesta.aviso)}</p>`
        : `${respuesta.archivos.map((archivo, indice) => `<figure class="archivo-generado">
            <figcaption><code>${esc(archivo.ruta)}</code><button class="boton" type="button" data-copiar="${indice}">${icono('copy')}Copiar</button></figcaption>
            <pre>${esc(archivo.texto)}</pre></figure>`).join('')}
          <figure class="archivo-generado"><figcaption><span>Para ejecutarlo</span><button class="boton" type="button" data-copiar="comando">${icono('copy')}Copiar</button></figcaption><pre>${esc(respuesta.comando)}</pre></figure>`;
      contenedor.querySelector('#guardar-caso').disabled = Boolean(respuesta.aviso);
      if (detenerBoton().hidden) contenedor.querySelector('#ejecutar-caso').disabled = Boolean(respuesta.aviso);
      contenedor.querySelectorAll('[data-copiar]').forEach((boton) => boton.addEventListener('click', async () => {
        const texto = boton.dataset.copiar === 'comando' ? respuesta.comando : respuesta.archivos[Number(boton.dataset.copiar)].texto;
        try {
          await navigator.clipboard.writeText(texto);
          avisar('Copiado', 'ok');
        } catch {
          avisar('El navegador no dejó copiar: selecciona el texto a mano.', 'falla');
        }
      }));
      pintarIconos(contenedor);
    } catch (error) {
      if (activo) contenedor.querySelector('#vista-codigo').innerHTML = `<p class="aviso-codigo">${esc(error.message)}</p>`;
    }
  }

  function programar() {
    clearTimeout(temporizador);
    temporizador = setTimeout(actualizarVista, 350);
  }

  contenedor.innerHTML = `<header class="cabecera-vista">
      <div><h1>${esc(caso.id)}: ${esc(caso.nombre || 'Sin nombre')}</h1><p class="texto-suave">Arma la prueba con lo que tu proyecto ya tiene. No usa a Claude ni gasta tokens.</p></div>
      <div class="barra">
        <a class="boton" href="#/req/${encodeURIComponent(requerimiento)}">${icono('arrow-left')}Casos</a>
        ${siguiente ? `<a class="boton" href="#/armar/${encodeURIComponent(requerimiento)}/${encodeURIComponent(siguiente)}">Siguiente caso</a>` : ''}
      </div>
    </header>
    <div class="ayudante">
      <section class="ayudante-pasos" aria-label="Pasos de la prueba">
        <details class="tarjeta del-excel" open><summary>Lo que dice el Excel</summary>
          <p class="texto-excel">${esc(caso.pasos || 'Sin pasos')}</p>
          ${caso.esperado ? `<p class="texto-excel"><strong>Resultado esperado:</strong> ${esc(caso.esperado)}</p>` : ''}
        </details>
        <ol class="lista-armada" id="lista-pasos"></ol>
        <button class="boton" type="button" id="agregar-paso">${icono('plus')}Agregar paso</button>
      </section>
      <section class="ayudante-codigo" aria-label="Código generado">
        <div class="barra barra-codigo">
          <button class="boton boton-primario boton-grande" type="button" id="ejecutar-caso">${icono('play')}Guardar y ejecutar</button>
          <button class="boton boton-grande" type="button" id="guardar-caso">${icono('save')}Solo guardar</button>
          <button class="boton boton-peligro" type="button" id="detener-caso" hidden>${icono('square')}Detener</button>
        </div>
        <div id="resultado-caso" aria-live="polite"></div>
        <div id="vista-codigo" aria-live="polite"></div>
      </section>
    </div>
    <datalist id="pasos-existentes">${catalogo.pasos.map((paso) => `<option value="${esc(paso.texto)}"></option>`).join('')}</datalist>
    <datalist id="claves-config">${catalogo.claves.map((clave) => `<option value="config:${esc(clave)}">Leer ${esc(clave)} de la configuración</option>`).join('')}</datalist>`;

  const lista = contenedor.querySelector('#lista-pasos');
  lista.addEventListener('input', (evento) => {
    const campo = evento.target;
    if (campo.dataset.texto !== undefined) pasos[campo.dataset.texto].texto = campo.value;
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
  async function senalar(boton) {
    const { paso, accion, argumento } = boton.dataset;
    avisar('En la ventana que se abre: navega hasta la pantalla, pulsa "Elegir elemento para Runly" y haz clic en él.', 'info');
    try {
      const { valor } = await conCarga(boton, 'Esperando tu clic…', () => api('POST', '/api/ayudante/elegir', {}));
      if (!activo) return;
      const destino = pasos[paso]?.acciones[accion];
      if (!destino) return;
      for (let indice = 0; indice < Number(argumento); indice++) destino.argumentos[indice] ??= '';
      destino.argumentos[argumento] = valor;
      pintarPasos();
      programar();
    } catch (error) {
      if (activo) avisar(error.message, 'falla');
    }
    pintarIconos(contenedor);
  }

  lista.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button');
    if (!boton) return;
    if (boton.dataset.senalar !== undefined) return senalar(boton);
    if (boton.dataset.quitar !== undefined) pasos.splice(Number(boton.dataset.quitar), 1);
    else if (boton.dataset.subir !== undefined) pasos.splice(boton.dataset.subir - 1, 0, ...pasos.splice(Number(boton.dataset.subir), 1));
    else if (boton.dataset.quitarAccion !== undefined) pasos[boton.dataset.paso].acciones.splice(Number(boton.dataset.quitarAccion), 1);
    else return;
    existentes = [];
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
      avisar(`Guardado: ${rutas.join(' y ')}`, 'ok');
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

  pintarPasos();
  await actualizarVista();
  return () => {
    activo = false;
    clearTimeout(temporizador);
    api('POST', '/api/ayudante/cerrar-selector', {}).catch(() => undefined);
  };
}
