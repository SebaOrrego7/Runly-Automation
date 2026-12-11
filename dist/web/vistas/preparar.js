import { api, avisar, conCarga, esc } from '../api.js';
import { activarDocumentos, agregarApoyo, campoDocumentos } from '../documentos.js';
import { icono, pintarIconos } from '../iconos.js';
import { activarReglas, campoReglas } from '../reglas.js';

export async function vistaPreparar(contenedor, requerimiento) {
  const base = `/api/requerimientos/${encodeURIComponent(requerimiento)}`;
  const [{ casos, titulo }, { documentos }, reglas] = await Promise.all([api('GET', `${base}/casos`), api('GET', `${base}/documentos`), api('GET', '/api/reglas')]);
  const lista = (nombres) => nombres.map((nombre) => `<li>${icono('file-text')}${esc(nombre)}</li>`).join('');
  contenedor.innerHTML = `<section class="paso-centrado" aria-labelledby="titulo-preparar">
    <h1 id="titulo-preparar">${esc(titulo || requerimiento)}</h1>
    <p class="texto-suave">${casos.length} ${casos.length === 1 ? 'caso' : 'casos'} · agrega aquí lo que Claude necesite</p>
    <form class="tarjeta form-columnas" id="form-preparar">
      ${campoDocumentos()}
      <ul class="documentos-plan" id="documentos-plan">${lista(documentos)}</ul>
      <label class="nota-plan">¿Algo que Claude deba saber? (opcional)<textarea name="nota" rows="3" placeholder="Cómo se entra, qué datos usar, qué debe verse al final"></textarea></label>
      ${campoReglas(reglas)}
      <div class="acciones acciones-paso">
        <a class="boton boton-volver boton-grande" href="#/">${icono('arrow-left')}Volver</a>
        <button class="boton boton-primario boton-grande" type="submit">Ir a automatizar${icono('arrow-right')}</button>
      </div>
    </form>
  </section>`;
  pintarIconos(contenedor);
  activarDocumentos(contenedor, requerimiento);
  activarReglas(contenedor, reglas);
  const entrada = contenedor.querySelector('.subir-zip input');
  const observador = new MutationObserver(async () => {
    if (contenedor.querySelector('.subir-zip[aria-busy]')) return;
    const actuales = await api('GET', `${base}/documentos`);
    const destino = contenedor.querySelector('#documentos-plan');
    if (!destino) return;
    destino.innerHTML = lista(actuales.documentos);
    pintarIconos(destino);
  });
  observador.observe(entrada.closest('.subir-zip'), { attributeFilter: ['aria-busy'] });
  contenedor.querySelector('#form-preparar').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const nota = evento.target.elements.nota.value.trim();
    try {
      if (nota) await conCarga(evento.submitter, 'Guardando…', () => agregarApoyo(new File([nota], 'nota-del-plan.txt'), requerimiento));
      location.hash = `#/automatizar/${encodeURIComponent(requerimiento)}`;
    } catch (error) {
      avisar(error.message, 'falla');
    }
  });
  return () => observador.disconnect();
}
