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

export function activarDocumentos(raiz, requerimiento) {
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}/documentos`;
  const cajas = [...raiz.querySelectorAll('.subir-zip, .boton-zip')];
  if (cajas.length === 0) return;
  api('GET', ruta).then(({ documentos }) => cajas.forEach((caja) => mostrar(caja, documentos.length, caja.classList.contains('boton-zip')))).catch(() => undefined);
  for (const caja of cajas) {
    const entrada = caja.querySelector('input');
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
        mostrar(caja, datos.documentos.length, compacto);
        avisar(`Se agregaron ${agregados} ${agregados === 1 ? 'archivo' : 'archivos'}. Claude los revisa antes de preguntarte.`, 'ok');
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
