import { api, avisar, ErrorApi, spinner } from './api.js';
import { icono, pintarIconos } from './iconos.js';

export function campoDocumentos() {
  return `<label class="subir-zip">
    <span class="icono-zip">${icono('folder-archive')}</span>
    <span class="texto-zip"><strong>Documentos del requerimiento</strong><span class="estado-zip">Opcional · el .zip con el requerimiento y los archivos de carga</span></span>
    <span class="boton boton-fantasma">Elegir .zip</span>
    <input type="file" accept=".zip" class="oculto-visual">
  </label>`;
}

export function botonDocumentos() {
  return `<label class="boton boton-zip" title="Sube el .zip del requerimiento (documentos y archivos de carga)">
    ${icono('folder-archive')}Documentos<span class="estado-zip"></span>
    <input type="file" accept=".zip" class="oculto-visual">
  </label>`;
}

function mostrar(caja, cantidad, compacto) {
  const estado = caja.querySelector('.estado-zip');
  if (compacto) estado.textContent = cantidad ? ` · ${cantidad}` : '';
  else if (cantidad) estado.textContent = `${cantidad} archivos listos para Claude`;
  caja.classList.toggle('con-documentos', cantidad > 0);
}

export function activarDocumentos(raiz, requerimiento) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/documentos`;
  const cajas = [...raiz.querySelectorAll('.subir-zip, .boton-zip')];
  if (cajas.length === 0) return;
  api('GET', ruta).then(({ documentos }) => cajas.forEach((caja) => mostrar(caja, documentos.length, caja.classList.contains('boton-zip')))).catch(() => undefined);
  for (const caja of cajas) {
    const entrada = caja.querySelector('input');
    entrada.addEventListener('change', async () => {
      const archivo = entrada.files[0];
      if (!archivo) return;
      const compacto = caja.classList.contains('boton-zip');
      const estado = caja.querySelector('.estado-zip');
      caja.setAttribute('aria-busy', 'true');
      estado.innerHTML = `${spinner('chico')}${compacto ? '' : `Subiendo ${archivo.name}…`}`;
      try {
        const respuesta = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: archivo });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new ErrorApi(datos.error ?? `Error ${respuesta.status}`, respuesta.status, datos);
        mostrar(caja, datos.documentos.length, compacto);
        avisar(`Se agregaron ${datos.agregados} archivos del .zip. Claude los revisa antes de preguntarte.`, 'ok');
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
