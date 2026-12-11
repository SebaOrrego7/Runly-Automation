import { api, esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

export async function abrirEditor(ruta, alGuardar) {
  const archivo = await api('GET', `/api/automatizacion/archivo?ruta=${encodeURIComponent(ruta)}`);
  let { huella } = archivo;
  let rechazado = null;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'dialogo-editor';
  dialogo.setAttribute('aria-labelledby', 'titulo-editor');
  dialogo.innerHTML = `<header><h2 id="titulo-editor" title="${esc(ruta)}">${esc(ruta.split('/').at(-1))}</h2>
      <button class="boton-icono" type="button" data-cerrar aria-label="Cerrar" title="Cerrar">${icono('x')}</button></header>
    <textarea spellcheck="false" wrap="off" aria-label="Código de ${esc(ruta)}"></textarea>
    <footer><p role="status"></p><button class="boton" type="button" data-cerrar>Cancelar</button><button class="boton boton-primario" type="button" data-guardar>Guardar</button></footer>`;
  const area = dialogo.querySelector('textarea');
  const estado = dialogo.querySelector('footer p');
  area.value = archivo.texto;
  const guardar = async () => {
    estado.textContent = 'Guardando…';
    try {
      ({ huella } = await api('PUT', '/api/automatizacion/archivo', { ruta, texto: area.value, huella, forzar: area.value === rechazado }));
      alGuardar(area.value);
      dialogo.close('guardado');
    } catch (error) {
      if (error.estado === 422) rechazado = area.value;
      estado.textContent = error.message;
    }
  };
  const cerrar = () => {
    if (area.value !== archivo.texto && !dialogo.dataset.descartar) {
      dialogo.dataset.descartar = 'si';
      estado.textContent = 'Hay cambios sin guardar. Cierra otra vez para descartarlos.';
      return;
    }
    dialogo.close();
  };
  area.addEventListener('keydown', (evento) => {
    if (evento.key === 'Tab' && !evento.shiftKey) {
      evento.preventDefault();
      area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end');
    }
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 's') {
      evento.preventDefault();
      void guardar();
    }
  });
  area.addEventListener('input', () => { delete dialogo.dataset.descartar; estado.textContent = ''; });
  dialogo.addEventListener('cancel', (evento) => { evento.preventDefault(); cerrar(); });
  dialogo.addEventListener('click', (evento) => {
    if (evento.target.closest('[data-cerrar]')) cerrar();
    if (evento.target.closest('[data-guardar]')) void guardar();
  });
  document.body.append(dialogo);
  pintarIconos(dialogo);
  dialogo.showModal();
  area.setSelectionRange(0, 0);
  area.focus();
  return new Promise((resolver) => dialogo.addEventListener('close', () => {
    dialogo.remove();
    resolver(dialogo.returnValue === 'guardado');
  }));
}
