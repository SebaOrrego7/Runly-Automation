import { api, avisar, conCarga, esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const DIBUJOS = { falta: 'circle-x', aviso: 'triangle-alert', ok: 'circle-check' };

export const botonRevisar = () => `<button class="boton" type="button" id="revisar-plan" title="Busca lo que falta antes de automatizar. Usa unos pocos tokens.">${icono('search')}Revisar antes</button>`;

export function pintarRevision(destino, { puntos, costo, tokens }) {
  const pendientes = puntos.filter((punto) => punto.nivel !== 'ok').length;
  destino.hidden = false;
  destino.innerHTML = `<header>
      <h2>${pendientes ? `${pendientes} ${pendientes === 1 ? 'cosa' : 'cosas'} por resolver antes de automatizar` : 'Todo listo para automatizar'}</h2>
      <button class="boton-icono" type="button" data-cerrar-revision aria-label="Cerrar la revisión">${icono('x')}</button>
    </header>
    <ul>${puntos.map((punto) => `<li class="nivel-${esc(punto.nivel)}">${icono(DIBUJOS[punto.nivel] ?? 'triangle-alert')}
      <div><strong>${esc(punto.titulo)}</strong>${punto.detalle ? `<p>${esc(punto.detalle)}</p>` : ''}
      ${(punto.casos ?? []).length ? `<span class="revision-casos">${punto.casos.map((id) => `<code>${esc(id)}</code>`).join('')}</span>` : ''}</div></li>`).join('')}</ul>
    <small>Revisión: ${tokens >= 1000 ? `${Math.round(tokens / 1000)} mil` : tokens} tokens · ≈ US$${costo.toLocaleString('es-CL', { maximumFractionDigits: 3, minimumFractionDigits: 2 })}</small>`;
  pintarIconos(destino);
  destino.querySelector('[data-cerrar-revision]').addEventListener('click', () => { destino.hidden = true; });
}

export function activarRevision(contenedor, requerimiento) {
  contenedor.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('#revisar-plan');
    if (!boton) return;
    await conCarga(boton, 'Revisando…', async () => {
      try {
        pintarRevision(contenedor.querySelector('#revision-plan'), await api('POST', '/api/revision', { requerimiento }));
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
  });
}
