import { api, avisar, ErrorApi, esc, spinner } from './api.js';
import { icono, pintarIconos } from './iconos.js';

export function campoDocumentos() {
  return `<label class="subir-zip">
    <span class="icono-zip">${icono('folder-archive')}</span>
    <span class="texto-zip"><strong>Documentos de apoyo</strong><span class="estado-zip">Opcional: manuales, datos de prueba, usuarios o archivos para cargar</span></span>
    <span class="boton boton-fantasma">Elegir archivos</span>
    <input type="file" multiple class="oculto-visual">
  </label>`;
}

export function botonDocumentos() {
  return `<label class="boton boton-zip" title="Agrega documentos de apoyo (manuales, datos de prueba, archivos para cargar)">
    ${icono('folder-archive')}Documentos<span class="estado-zip"></span>
    <input type="file" multiple class="oculto-visual">
  </label>`;
}

function mostrar(caja, cantidad, compacto) {
  const estado = caja.querySelector('.estado-zip');
  if (compacto) estado.textContent = cantidad ? ` · ${cantidad}` : '';
  else if (cantidad) estado.textContent = `${cantidad} archivos listos para Claude`;
  caja.classList.toggle('con-documentos', cantidad > 0);
}

export async function agregarApoyo(archivo, requerimiento) {
  const respuesta = await fetch(`/api/requerimientos/${encodeURIComponent(requerimiento)}/documentos`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': encodeURIComponent(archivo.name) }, body: archivo });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new ErrorApi(datos.error ?? `Error ${respuesta.status}`, respuesta.status, datos);
  return datos;
}

function verDocumentos(requerimiento, documentos, entrada, alCambiar) {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'selector-carpetas lista-documentos';
  dialogo.setAttribute('aria-labelledby', 'titulo-documentos');
  const pintar = () => {
    dialogo.innerHTML = `<header><h2 id="titulo-documentos">Documentos de apoyo</h2><button type="button" class="boton-icono" data-cerrar aria-label="Cerrar">${icono('x')}</button></header>
      <ul class="lista-carpetas">${documentos.map((nombre) => `<li class="fila-documento">${icono('file-text')}<span>${esc(nombre)}</span><button type="button" class="boton-icono" data-quitar="${esc(nombre)}" aria-label="Quitar ${esc(nombre)}" title="Quitar">${icono('trash-2')}</button></li>`).join('')}</ul>
      <footer><span class="texto-suave">Claude los lee antes de preguntarte.</span><button type="button" class="boton boton-primario" data-agregar>${icono('file-up')}Agregar archivos</button></footer>`;
    pintarIconos(dialogo);
  };
  dialogo.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button');
    if (!boton) return;
    if (boton.hasAttribute('data-agregar')) {
      dialogo.close();
      entrada.click();
    } else if (boton.dataset.quitar) {
      try {
        ({ documentos } = await api('DELETE', `/api/requerimientos/${encodeURIComponent(requerimiento)}/documentos?nombre=${encodeURIComponent(boton.dataset.quitar)}`));
        alCambiar(documentos);
        if (documentos.length) pintar();
        else dialogo.close();
      } catch (error) {
        avisar(error.message, 'falla');
      }
    } else dialogo.close();
  });
  dialogo.addEventListener('close', () => dialogo.remove());
  document.body.append(dialogo);
  pintar();
  dialogo.showModal();
}

export function activarDocumentos(raiz, requerimiento) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/documentos`;
  const cajas = [...raiz.querySelectorAll('.subir-zip, .boton-zip')];
  if (cajas.length === 0) return;
  let guardados = [];
  const actualizar = (documentos) => {
    guardados = documentos;
    cajas.forEach((caja) => mostrar(caja, documentos.length, caja.classList.contains('boton-zip')));
  };
  api('GET', ruta).then(({ documentos }) => actualizar(documentos)).catch(() => undefined);
  for (const caja of cajas) {
    const entrada = caja.querySelector('input');
    caja.addEventListener('click', (evento) => {
      if (evento.target === entrada || !guardados.length || !caja.classList.contains('boton-zip')) return;
      evento.preventDefault();
      verDocumentos(requerimiento, guardados, entrada, actualizar);
    });
    entrada.addEventListener('change', async () => {
      const archivos = [...entrada.files];
      if (archivos.length === 0) return;
      const compacto = caja.classList.contains('boton-zip');
      const estado = caja.querySelector('.estado-zip');
      caja.setAttribute('aria-busy', 'true');
      estado.innerHTML = `${spinner('chico')}${compacto ? '' : `Subiendo ${archivos.length === 1 ? esc(archivos[0].name) : `${archivos.length} archivos`}…`}`;
      try {
        let agregados = 0;
        let datos = {};
        for (const archivo of archivos) {
          datos = await agregarApoyo(archivo, requerimiento);
          agregados += datos.agregados;
        }
        guardados = datos.documentos;
        mostrar(caja, datos.documentos.length, compacto);
        avisar(`${agregados === 1 ? 'Se agregó 1 archivo' : `Se agregaron ${agregados} archivos`}. Claude los revisa antes de preguntarte.`, 'ok');
      } catch (error) {
        estado.textContent = compacto ? '' : 'No se pudo subir. Prueba otra vez.';
        avisar(error.message, 'falla');
      } finally {
        caja.removeAttribute('aria-busy');
        entrada.value = '';
        pintarIconos(caja);
      }
    });
  }
}
